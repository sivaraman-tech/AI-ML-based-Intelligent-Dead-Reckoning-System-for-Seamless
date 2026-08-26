"""
data_simulation.py

Simulate a ground-truth walking path (rectangular loop), synthetic noisy
accelerometer and gyroscope readings consistent with that path, and a GPS
track with a deliberate signal-loss window (simulating a tunnel).

Produces and returns a dictionary containing:
 - t: time vector (seconds)
 - gt_pos: ground-truth positions, shape (N,2)
 - gt_heading: ground-truth heading (radians)
 - acc: simulated accelerometer readings in device/body frame, shape (N,3)
 - gyro: simulated gyroscope readings (rad/s) in device/body frame, shape (N,3)
 - gps_pos: GPS positions (with NaNs during signal loss), shape (N,2)
 - gps_available: boolean mask of GPS availability
 - step_times: array of ground-truth step event times
 - step_indices: indices into t for each step

Run as a script to visualize the path and sample signals and save an .npz file.

Dependencies: numpy, scipy, matplotlib
"""

import os
import numpy as np
from scipy.signal.windows import gaussian
import matplotlib.pyplot as plt


def simulate_rectangular_path(segment_lengths=(20.0, 10.0), speed=1.4, dt=0.01,
                               seed=1, tunnel_start=25.0, tunnel_duration=10.0):
    """
    Simulate a rectangular loop: two segments of length Lx and two of Ly.
    The walker moves at constant forward speed along edges and turns instantaneously
    (we soften turns over a short duration).

    Parameters
    - segment_lengths: (Lx, Ly) lengths of rectangle sides in meters
    - speed: walking speed (m/s)
    - dt: sampling interval for simulated sensors (s)
    - seed: RNG seed for reproducibility
    - tunnel_start, tunnel_duration: time (s) where GPS is lost

    Returns dict described in module docstring.
    """
    rng = np.random.RandomState(seed)

    Lx, Ly = segment_lengths
    # Construct waypoints for a rectangle (closed loop)
    waypoints = np.array([
        [0.0, 0.0],
        [Lx, 0.0],
        [Lx, Ly],
        [0.0, Ly],
        [0.0, 0.0]
    ])

    # Compute lengths of each segment and times
    seg_vecs = waypoints[1:] - waypoints[:-1]
    seg_lens = np.linalg.norm(seg_vecs, axis=1)
    seg_times = seg_lens / speed
    total_time = seg_times.sum()

    # Add a little pause at the final point to show closure
    total_time += 2.0

    t = np.arange(0, total_time, dt)
    N = len(t)

    # Build ground-truth position and heading by traversing segments
    gt_pos = np.zeros((N, 2))
    gt_heading = np.zeros(N)

    current_time = 0.0
    idx = 0
    for si, (vec, seg_t) in enumerate(zip(seg_vecs, seg_times)):
        seg_steps = int(np.round(seg_t / dt))
        if seg_steps == 0:
            continue
        direction = vec / np.linalg.norm(vec)
        # positions for this segment
        for s in range(seg_steps):
            if idx >= N:
                break
            frac = s / max(1, seg_steps - 1)
            gt_pos[idx] = waypoints[si] + direction * (frac * seg_lens[si])
            gt_heading[idx] = np.arctan2(direction[1], direction[0])
            idx += 1
        current_time += seg_t
        # soft turn over a small number of samples
        turn_duration = 0.5  # seconds
        turn_steps = int(np.round(turn_duration / dt))
        next_dir = seg_vecs[(si + 1) % len(seg_vecs)]
        next_dir = next_dir / np.linalg.norm(next_dir)
        start_heading = np.arctan2(direction[1], direction[0])
        end_heading = np.arctan2(next_dir[1], next_dir[0])
        # unwrap difference
        dh = (end_heading - start_heading + np.pi) % (2 * np.pi) - np.pi
        for s in range(turn_steps):
            if idx >= N:
                break
            frac = (s + 1) / (turn_steps + 1)
            gt_pos[idx] = waypoints[si] + direction * seg_lens[si]  # hold last point
            gt_heading[idx] = start_heading + dh * frac
            idx += 1

    # Fill remaining indices (if any) with final waypoint
    while idx < N:
        gt_pos[idx] = waypoints[-1]
        gt_heading[idx] = gt_heading[idx - 1] if idx > 0 else 0.0
        idx += 1

    # Compute velocity and acceleration numerically (in world frame)
    vel = np.gradient(gt_pos, dt, axis=0)
    acc_world = np.gradient(vel, dt, axis=0)

    # Simulate gyroscope readings: angular velocity about z is heading derivative
    gyro_z = np.gradient(gt_heading, dt)
    gyro = np.zeros((N, 3))
    gyro[:, 2] = gyro_z  # assume no roll/pitch motions
    # Add small noise
    gyro += rng.normal(scale=0.01, size=gyro.shape)

    # Simulate accelerometer: in device/body frame. For simplicity assume the device
    # is aligned with the horizontal plane (no pitch/roll). So body-frame accel =
    # world-frame horizontal accel rotated into heading frame. Also add vertical
    # component due to stepping (periodic pulses) + gravity in z (downwards ~9.81)
    acc = np.zeros((N, 3))

    # Horizontal accel in world frame -> rotate into body frame
    for i in range(N):
        yaw = gt_heading[i]
        R = np.array([[np.cos(yaw), np.sin(yaw)],
                      [-np.sin(yaw), np.cos(yaw)]])  # world->body for x,y
        acc_body_xy = R.dot(acc_world[i])
        acc[i, 0:2] = acc_body_xy

    # gravity (z) and stepping vertical oscillation
    g = 9.81
    acc[:, 2] = -g  # accelerometer measures gravity as negative z (device coord)

    # Create step events (ground truth) based on cadence ~ speed / avg_step_len
    avg_step_len = 0.75  # meters
    cadence = speed / avg_step_len  # steps per second
    # create step times with small variability
    step_times = []
    t0 = 0.5
    cur = t0
    while cur < t[-1] - 0.5:
        step_times.append(cur)
        # small variability in interval
        cur += rng.normal(loc=1.0 / cadence, scale=0.03)
    step_times = np.array(step_times)
    # Create vertical acceleration pulses at step times
    pulse_width_sec = 0.12
    pulse_width = int(np.round(pulse_width_sec / dt))
    if pulse_width < 3:
        pulse_width = 3
    window = gaussian(pulse_width, std=pulse_width / 6.0)
    window = window / np.max(window)

    step_indices = []
    for st in step_times:
        idx0 = int(np.searchsorted(t, st))
        step_indices.append(idx0)
        for k in range(len(window)):
            ii = idx0 + k - len(window) // 2
            if 0 <= ii < N:
                # vertical acceleration pulse (add positive upward acceleration)
                acc[ii, 2] += 1.2 * window[k] + rng.normal(scale=0.05)

    step_indices = np.array(step_indices, dtype=int)

    # Add random sensor noise to accel xy components
    acc[:, 0:2] += rng.normal(scale=0.05, size=(N, 2))

    # Simulate small random orientation jitter (affects measured accel direction)
    yaw_jitter = rng.normal(scale=0.01, size=N)
    for i in range(N):
        # rotate horizontal accel a bit
        c = np.cos(yaw_jitter[i])
        s = np.sin(yaw_jitter[i])
        Rj = np.array([[c, -s], [s, c]])
        acc[i, 0:2] = Rj.dot(acc[i, 0:2])

    # Simulate GPS: sample at 1 Hz and add noise; linearly interpolate to sensor rate
    gps_dt = 1.0
    gps_t = np.arange(0, t[-1] + gps_dt, gps_dt)
    # sample ground truth positions at gps times (interpolate)
    gps_pos_samples = np.vstack([
        np.interp(gps_t, t, gt_pos[:, 0]),
        np.interp(gps_t, t, gt_pos[:, 1])
    ]).T
    # add noise
    gps_noise_sigma = 3.0  # meters (fairly noisy)
    gps_pos_samples += rng.normal(scale=gps_noise_sigma, size=gps_pos_samples.shape)

    # GPS signal loss window (tunnel)
    gps_available_samples = np.ones(len(gps_t), dtype=bool)
    tunnel_mask = (gps_t >= tunnel_start) & (gps_t < tunnel_start + tunnel_duration)
    gps_available_samples[tunnel_mask] = False

    # Interpolate GPS back to sensor timeline; when GPS unavailable set NaNs
    gps_pos = np.zeros((N, 2))
    gps_available = np.ones(N, dtype=bool)
    # For each time, find nearest gps sample index
    gps_idx_for_t = np.minimum((t / gps_dt).astype(int), len(gps_t) - 1)
    for i in range(N):
        gi = gps_idx_for_t[i]
        if gps_available_samples[gi]:
            gps_pos[i] = gps_pos_samples[gi]
            gps_available[i] = True
        else:
            gps_pos[i] = np.array([np.nan, np.nan])
            gps_available[i] = False

    # Also add small bias and drift to simulate multipath before/after tunnel
    drift = np.vstack([0.01 * t, -0.005 * t]).T
    gps_pos = np.where(np.isfinite(gps_pos), gps_pos + drift, gps_pos)

    data = dict(
        t=t,
        gt_pos=gt_pos,
        gt_heading=gt_heading,
        acc=acc,
        gyro=gyro,
        gps_pos=gps_pos,
        gps_available=gps_available,
        step_times=step_times,
        step_indices=step_indices,
        dt=dt,
    )
    return data


if __name__ == "__main__":
    # Quick demo and save
    data = simulate_rectangular_path()
    t = data['t']
    gt_pos = data['gt_pos']
    gps_pos = data['gps_pos']
    gps_avail = data['gps_available']
    acc = data['acc']
    gyro = data['gyro']

    # Save dataset to .npz for later modules in data/ directory
    os.makedirs('data', exist_ok=True)
    out_path = os.path.join('data', 'simulated_run.npz')
    np.savez(out_path, **data)
    print(f"Saved {out_path} with keys: {', '.join(data.keys())}")

    # Plot ground truth and GPS (show missing segment)
    plt.figure(figsize=(8, 6))
    plt.plot(gt_pos[:, 0], gt_pos[:, 1], '-k', label='ground truth')
    # show GPS where available
    mask = np.isfinite(gps_pos[:, 0])
    plt.scatter(gps_pos[mask, 0], gps_pos[mask, 1], c='r', s=10, label='GPS (available)')
    # mark GPS-missing intervals on path
    plt.scatter(gt_pos[~mask, 0], gt_pos[~mask, 1], c='gray', s=10, label='GPS (missing)')
    plt.axis('equal')
    plt.legend()
    plt.title('Simulated rectangular walk and GPS availability')
    plt.xlabel('x (m)')
    plt.ylabel('y (m)')
    plt.show()

    # Plot accelerometer magnitude and gyro z
    plt.figure(figsize=(10, 4))
    plt.plot(t, np.linalg.norm(acc, axis=1), label='acc magnitude')
    plt.xlabel('t (s)')
    plt.ylabel('acc (m/s^2)')
    plt.title('Accelerometer magnitude')
    plt.grid(True)
    plt.show()

    plt.figure(figsize=(10, 4))
    plt.plot(t, gyro[:, 2], label='gyro z (yaw rate)')
    plt.xlabel('t (s)')
    plt.ylabel('rad/s')
    plt.title('Gyroscope z (yaw rate)')
    plt.grid(True)
    plt.show()
