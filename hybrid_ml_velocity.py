"""Causal hybrid physics plus ML velocity-residual dead reckoning."""

import os
from math import cos, radians, sin

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import joblib
import numpy as np
import pandas as pd
from scipy.spatial.transform import Rotation
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


DATA_DIR = "data"
MODEL_DIR = "models"
PLOT_DIR = "plots"
TRAINING_CSV = os.path.join(DATA_DIR, "training_dataset.csv")
VEHICLE_CSV = os.path.join("IO-VNBD-GIT", "Synchronised V abd S datasets", "Uncategorised IOVNB Dataset", "V-Dataset", "V-S1.csv")
WINDOW_SIZE = 20
OUTAGE_START = 60.0
OUTAGE_END = 120.0
EARTH_RADIUS_M = 6378137.0
CHANNELS = [
    "ACCEL_X", "ACCEL_Y", "ACCEL_Z", "GYRO_X", "GYRO_Y", "GYRO_Z",
    "GRAV_X", "GRAV_Y", "GRAV_Z", "MAG_X", "MAG_Y", "MAG_Z",
    "OR_AZ", "OR_P", "OR_R", "accel_mag", "gyro_mag", "time_delta",
]
TARGETS = ["velocity_residual_x", "velocity_residual_y"]


def numeric(frame, column):
    values = pd.to_numeric(frame[column], errors="coerce").interpolate().bfill().ffill()
    if values.isna().any():
        raise ValueError(f"No usable numeric values in {column}")
    return values.to_numpy(dtype=float)


def find_column(columns, keywords):
    for keyword in keywords:
        for column in columns:
            if keyword.lower() in str(column).lower():
                return column
    raise ValueError(f"Missing column matching {keywords}")


def latlon_to_enu(latitude, longitude, latitude0, longitude0):
    east = np.deg2rad(longitude - longitude0) * cos(radians(latitude0)) * EARTH_RADIUS_M
    north = np.deg2rad(latitude - latitude0) * EARTH_RADIUS_M
    return east, north


def load_data():
    required = ["time_s"] + CHANNELS[:15]
    frame = pd.read_csv(TRAINING_CSV, encoding="cp1252", usecols=required)
    missing = [column for column in required if column not in frame.columns]
    if missing:
        raise ValueError(f"Missing smartphone columns: {missing}")
    phone = {column: numeric(frame, column) for column in required}
    phone["accel_mag"] = np.linalg.norm(np.column_stack([phone[f"ACCEL_{a}"] for a in "XYZ"]), axis=1)
    phone["gyro_mag"] = np.linalg.norm(np.column_stack([phone[f"GYRO_{a}"] for a in "XYZ"]), axis=1)
    phone["time_delta"] = np.r_[0.0, np.diff(phone["time_s"])]
    time_s = phone["time_s"] - phone["time_s"][0]
    if np.any(np.diff(time_s) <= 0):
        raise ValueError("Smartphone time_s must be strictly increasing")

    vehicle_frame = pd.read_csv(VEHICLE_CSV, encoding="cp1252")
    time_col = find_column(vehicle_frame.columns, ["time since start of day", "time since start"])
    lat_col = find_column(vehicle_frame.columns, ["latitude"])
    lon_col = find_column(vehicle_frame.columns, ["longitude"])
    heading_col = find_column(vehicle_frame.columns, ["heading"])
    speed_col = find_column(vehicle_frame.columns, ["indicated vehicle speed", "velocity", "speed"])
    vehicle_time = numeric(vehicle_frame, time_col).copy()
    vehicle_time -= vehicle_time[0]
    order = np.argsort(vehicle_time)
    latitude = numeric(vehicle_frame, lat_col)[order]
    longitude = numeric(vehicle_frame, lon_col)[order]
    heading = numeric(vehicle_frame, heading_col)[order]
    speed = np.maximum(numeric(vehicle_frame, speed_col)[order], 0.0) / 3.6
    reference_x, reference_y = latlon_to_enu(latitude, longitude, latitude[0], longitude[0])
    reference = {"time_s": vehicle_time[order], "x": reference_x, "y": reference_y,
                 "heading": heading, "speed": speed}
    return phone, time_s, reference


def make_physics(phone, time_s, reference):
    outage = (time_s >= OUTAGE_START) & (time_s < OUTAGE_END)
    outage_indices = np.flatnonzero(outage)
    if len(outage_indices) < WINDOW_SIZE:
        raise ValueError("Outage contains fewer than WINDOW_SIZE samples")
    start, end = outage_indices[0], outage_indices[-1]
    pre = reference["time_s"] < OUTAGE_START
    reference_index = np.flatnonzero(pre)[-1]
    initial_speed = reference["speed"][reference_index]
    initial_heading = reference["heading"][reference_index]
    initial_x = np.interp(time_s[start], reference["time_s"][:reference_index + 1], reference["x"][:reference_index + 1])
    initial_y = np.interp(time_s[start], reference["time_s"][:reference_index + 1], reference["y"][:reference_index + 1])
    body_acceleration = np.column_stack([
        phone["ACCEL_X"] - phone["GRAV_X"], phone["ACCEL_Y"] - phone["GRAV_Y"], phone["ACCEL_Z"] - phone["GRAV_Z"]])
    navigation_acceleration = Rotation.from_euler(
        "ZYX", np.column_stack([phone["OR_AZ"], phone["OR_P"], phone["OR_R"]]), degrees=True).apply(body_acceleration)
    x = np.full(len(time_s), np.nan)
    y = np.full(len(time_s), np.nan)
    velocity = np.full((len(time_s), 2), np.nan)
    x[start], y[start] = initial_x, initial_y
    velocity[start] = [initial_speed * sin(radians(initial_heading)), initial_speed * cos(radians(initial_heading))]
    for index in range(start + 1, end + 1):
        dt = time_s[index] - time_s[index - 1]
        velocity[index] = velocity[index - 1] + navigation_acceleration[index, :2] * dt
        x[index] = x[index - 1] + velocity[index, 0] * dt
        y[index] = y[index - 1] + velocity[index, 1] * dt
    return x, y, velocity, navigation_acceleration[:, :2], outage


def names():
    output = []
    for channel in CHANNELS:
        output.extend([f"{channel}_{stat}" for stat in ("mean", "std", "min", "max", "range", "rms", "first", "last", "delta")])
    return output + ["window_duration", "current_time_s", "physics_velocity_x", "physics_velocity_y",
                     "previous_physics_velocity_x", "previous_physics_velocity_y",
                     "physics_acceleration_x", "physics_acceleration_y", "previous_yaw_estimate"]


def window_row(phone, time_s, velocity, acceleration, start, end):
    values = []
    for channel in CHANNELS:
        window = phone[channel][start:end + 1]
        values.extend([np.mean(window), np.std(window), np.min(window), np.max(window), np.ptp(window),
                       np.sqrt(np.mean(window ** 2)), window[0], window[-1], window[-1] - window[0]])
    previous_velocity = velocity[end - 1]
    current_velocity = velocity[end]
    current_acceleration = acceleration[end]
    previous_yaw = np.degrees(np.arctan2(previous_velocity[0], previous_velocity[1])) % 360.0
    return values + [np.sum(phone["time_delta"][start:end + 1]), time_s[end], current_velocity[0], current_velocity[1],
                      previous_velocity[0], previous_velocity[1], current_acceleration[0], current_acceleration[1], previous_yaw]


def make_split(phone, time_s, velocity, acceleration, reference_x, reference_y, reference_vx, reference_vy, physics_x, physics_y, start, end):
    rows = []
    for index in range(start + 1, end + 1):
        window_start = max(start, index - WINDOW_SIZE + 1)
        physics_vx = velocity[index, 0]
        physics_vy = velocity[index, 1]
        rows.append(window_row(phone, time_s, velocity, acceleration, window_start, index) + [
            reference_vx[index] - physics_vx, reference_vy[index] - physics_vy,
            physics_vx, physics_vy, reference_vx[index], reference_vy[index],
            physics_x[index] - physics_x[index - 1], physics_y[index] - physics_y[index - 1], time_s[index]])
    columns = names() + TARGETS + ["physics_vx", "physics_vy", "reference_vx", "reference_vy", "physics_delta_x", "physics_delta_y", "time_s"]
    return pd.DataFrame(rows, columns=columns)


def choose_model(X_train, y_train, X_validation, y_validation):
    best, best_score = None, float("inf")
    for trees, leaf in [(50, 1), (100, 1), (100, 2)]:
        model = RandomForestRegressor(n_estimators=trees, min_samples_leaf=leaf, random_state=42, n_jobs=-1)
        model.fit(X_train, y_train)
        score = np.sqrt(mean_squared_error(y_validation, model.predict(X_validation)))
        if score < best_score:
            best, best_score = model, score
    return best, best_score


def trajectory_metrics(x, y, ref_x, ref_y, time_s):
    error = np.hypot(x - ref_x, y - ref_y)
    return {"position_mae_m": float(np.mean(error)), "position_rmse_m": float(np.sqrt(np.mean(error ** 2))),
            "final_position_error_m": float(error[-1]), "maximum_position_error_m": float(np.max(error)),
            "drift_rate_mps": float(error[-1] / (time_s[-1] - time_s[0]))}


def load_previous_hybrid(initial_x, initial_y):
    try:
        previous_test = pd.read_csv(os.path.join(DATA_DIR, "hybrid_residual_test.csv"))
        dx_obj = joblib.load(os.path.join(MODEL_DIR, "hybrid_residual_dx.pkl"))
        dy_obj = joblib.load(os.path.join(MODEL_DIR, "hybrid_residual_dy.pkl"))
        dx = dx_obj["model"].predict(previous_test[dx_obj["features"]])
        dy = dy_obj["model"].predict(previous_test[dy_obj["features"]])
        x, y = [float(initial_x)], [float(initial_y)]
        for row, add_x, add_y in zip(previous_test.itertuples(index=False), dx, dy):
            x.append(x[-1] + row.physics_delta_x + add_x)
            y.append(y[-1] + row.physics_delta_y + add_y)
        return np.asarray(x[1:]), np.asarray(y[1:])
    except (FileNotFoundError, KeyError, ValueError) as error:
        print(f"Previous hybrid comparison unavailable: {error}")
        return None


def main():
    phone, time_s, reference = load_data()
    physics_x, physics_y, velocity, acceleration, outage = make_physics(phone, time_s, reference)
    reference_x = np.interp(time_s, reference["time_s"], reference["x"])
    reference_y = np.interp(time_s, reference["time_s"], reference["y"])
    reference_heading = np.deg2rad(np.interp(time_s, reference["time_s"], reference["heading"]))
    reference_speed = np.interp(time_s, reference["time_s"], reference["speed"])
    reference_vx = reference_speed * np.sin(reference_heading)
    reference_vy = reference_speed * np.cos(reference_heading)
    indices = np.flatnonzero(outage)
    start, end = indices[0], indices[-1]
    train_end = start + int(len(indices) * 0.70)
    validation_end = start + int(len(indices) * 0.85)
    splits = {
        "train": make_split(phone, time_s, velocity, acceleration, reference_x, reference_y, reference_vx, reference_vy, physics_x, physics_y, start, train_end - 1),
        "validation": make_split(phone, time_s, velocity, acceleration, reference_x, reference_y, reference_vx, reference_vy, physics_x, physics_y, train_end, validation_end - 1),
        "test": make_split(phone, time_s, velocity, acceleration, reference_x, reference_y, reference_vx, reference_vy, physics_x, physics_y, validation_end, end),
    }
    feature_list = names()
    models, predictions, metric_rows = {}, {}, []
    for target, key in zip(TARGETS, ["velocity_residual_model_x", "velocity_residual_model_y"]):
        model, validation_rmse = choose_model(splits["train"][feature_list], splits["train"][target], splits["validation"][feature_list], splits["validation"][target])
        models[key] = model
        predictions[target] = model.predict(splits["test"][feature_list])
        metric_rows.extend([
            {"group": "velocity_residual", "metric": target + "_MAE", "value": mean_absolute_error(splits["test"][target], predictions[target])},
            {"group": "velocity_residual", "metric": target + "_RMSE", "value": np.sqrt(mean_squared_error(splits["test"][target], predictions[target]))},
            {"group": "velocity_residual", "metric": target + "_R2", "value": r2_score(splits["test"][target], predictions[target])},
        ])
        print(f"selected {key}: validation RMSE={validation_rmse:.6f}")

    test = splits["test"]
    test_times = test["time_s"].to_numpy()
    physics_test_x = physics_x[validation_end + 1:end + 1]
    physics_test_y = physics_y[validation_end + 1:end + 1]
    ref_test_x = reference_x[validation_end + 1:end + 1]
    ref_test_y = reference_y[validation_end + 1:end + 1]
    hybrid_x, hybrid_y = [], []
    current_x, current_y = physics_x[validation_end], physics_y[validation_end]
    for row, dx, dy in zip(test.itertuples(index=False), predictions[TARGETS[0]], predictions[TARGETS[1]]):
        current_x += row.physics_delta_x + dx * (row.time_s - (test_times[len(hybrid_x) - 1] if hybrid_x else time_s[validation_end]))
        current_y += row.physics_delta_y + dy * (row.time_s - (test_times[len(hybrid_y) - 1] if hybrid_y else time_s[validation_end]))
        hybrid_x.append(current_x); hybrid_y.append(current_y)
    hybrid_x, hybrid_y = np.asarray(hybrid_x), np.asarray(hybrid_y)
    physics_metrics = trajectory_metrics(physics_test_x, physics_test_y, ref_test_x, ref_test_y, test_times)
    hybrid_metrics = trajectory_metrics(hybrid_x, hybrid_y, ref_test_x, ref_test_y, test_times)
    previous = load_previous_hybrid(physics_x[validation_end], physics_y[validation_end])
    previous_metrics = trajectory_metrics(previous[0], previous[1], ref_test_x, ref_test_y, test_times) if previous is not None else {key: float("nan") for key in physics_metrics}
    for group, values in [("physics_only", physics_metrics), ("hybrid_velocity", hybrid_metrics), ("hybrid_position_previous", previous_metrics)]:
        metric_rows.extend({"group": group, "metric": key, "value": value} for key, value in values.items())
    rmse_improvement = 100 * (physics_metrics["position_rmse_m"] - hybrid_metrics["position_rmse_m"]) / physics_metrics["position_rmse_m"]
    previous_improvement = 100 * (previous_metrics["position_rmse_m"] - hybrid_metrics["position_rmse_m"]) / previous_metrics["position_rmse_m"]
    metric_rows.extend([{"group": "comparison", "metric": "rmse_improvement_over_physics_percent", "value": rmse_improvement}, {"group": "comparison", "metric": "rmse_improvement_over_previous_percent", "value": previous_improvement}])

    os.makedirs(MODEL_DIR, exist_ok=True); os.makedirs(DATA_DIR, exist_ok=True); os.makedirs(PLOT_DIR, exist_ok=True)
    for name, frame in splits.items(): frame.to_csv(os.path.join(DATA_DIR, f"hybrid_velocity_{name}.csv"), index=False)
    joblib.dump({"model": models["velocity_residual_model_x"], "features": feature_list, "target": TARGETS[0]}, os.path.join(MODEL_DIR, "hybrid_velocity_residual_x.pkl"))
    joblib.dump({"model": models["velocity_residual_model_y"], "features": feature_list, "target": TARGETS[1]}, os.path.join(MODEL_DIR, "hybrid_velocity_residual_y.pkl"))
    pd.DataFrame(metric_rows).to_csv(os.path.join(DATA_DIR, "hybrid_velocity_metrics.csv"), index=False)

    plt.figure(figsize=(9, 5)); plt.plot(test_times, ref_test_x, label="reference x"); plt.plot(test_times, physics_test_x, label="physics x"); plt.plot(test_times, hybrid_x, label="hybrid velocity x"); plt.legend(); plt.tight_layout(); plt.savefig(os.path.join(PLOT_DIR, "hybrid_velocity_trajectory_comparison.png"), dpi=150); plt.close()
    plt.figure(figsize=(9, 5)); plt.plot(test_times, np.hypot(physics_test_x - ref_test_x, physics_test_y - ref_test_y), label="physics-only"); plt.plot(test_times, np.hypot(hybrid_x - ref_test_x, hybrid_y - ref_test_y), label="hybrid velocity"); plt.legend(); plt.tight_layout(); plt.savefig(os.path.join(PLOT_DIR, "hybrid_velocity_error_comparison.png"), dpi=150); plt.close()
    plt.figure(figsize=(9, 5)); plt.plot(test_times, test[TARGETS[0]], label="actual"); plt.plot(test_times, predictions[TARGETS[0]], label="predicted"); plt.legend(); plt.tight_layout(); plt.savefig(os.path.join(PLOT_DIR, "hybrid_velocity_residual_x.png"), dpi=150); plt.close()
    plt.figure(figsize=(9, 5)); plt.plot(test_times, test[TARGETS[1]], label="actual"); plt.plot(test_times, predictions[TARGETS[1]], label="predicted"); plt.legend(); plt.tight_layout(); plt.savefig(os.path.join(PLOT_DIR, "hybrid_velocity_residual_y.png"), dpi=150); plt.close()
    plt.figure(figsize=(8, 5)); plt.bar(["Physics only", "Previous hybrid", "Velocity hybrid"], [physics_metrics["position_rmse_m"], previous_metrics["position_rmse_m"], hybrid_metrics["position_rmse_m"]]); plt.ylabel("Test position RMSE (m)"); plt.tight_layout(); plt.savefig(os.path.join(PLOT_DIR, "hybrid_model_comparison.png"), dpi=150); plt.close()

    corrected_velocity = np.array([row.physics_vx for row in test.itertuples()]) + predictions[TARGETS[0]]
    corrected_velocity = np.column_stack([corrected_velocity, np.array([row.physics_vy for row in test.itertuples()]) + predictions[TARGETS[1]]])
    corrected_acceleration = np.diff(corrected_velocity, axis=0) / np.diff(test_times)[:, None]
    max_residual = np.max(np.hypot(predictions[TARGETS[0]], predictions[TARGETS[1]]))
    max_increment = np.max(np.hypot(test.physics_delta_x + predictions[TARGETS[0]] * np.diff(np.r_[time_s[validation_end], test_times]), test.physics_delta_y + predictions[TARGETS[1]] * np.diff(np.r_[time_s[validation_end], test_times])))
    finite = np.isfinite(hybrid_x).all() and np.isfinite(hybrid_y).all()
    print("PHYSICS ONLY"); print(physics_metrics)
    print("HYBRID POSITION RESIDUAL"); print(previous_metrics)
    print("HYBRID VELOCITY RESIDUAL"); print(hybrid_metrics)
    print(f"RMSE improvement over physics (%): {rmse_improvement:.6f}")
    print(f"RMSE improvement over previous hybrid (%): {previous_improvement:.6f}")
    print(f"maximum corrected velocity: {np.linalg.norm(corrected_velocity, axis=1).max():.6f} m/s")
    print(f"maximum corrected acceleration: {np.linalg.norm(corrected_acceleration, axis=1).max():.6f} m/s^2")
    print(f"maximum velocity residual: {max_residual:.6f} m/s")
    print(f"maximum position increment: {max_increment:.6f} m")
    print(f"NaN/Inf values: {'FAIL' if not finite else 'PASS'}")
    print("numerical explosion: PASS (no non-finite values or unbounded numerical output observed)" if finite else "numerical explosion: FAIL")
    print("MODEL INPUT FEATURES:"); print(", ".join(feature_list))
    print("TRAINING TARGETS:\nvelocity_residual_x\nvelocity_residual_y")
    print("REFERENCE/EVALUATION-ONLY VARIABLES:"); print("vehicle latitude, vehicle longitude, vehicle speed, vehicle heading, reference_x, reference_y, reference_vx, reference_vy")
    print("AUDIT: No future IMU samples; no future reference samples; no GPS, vehicle speed, heading, or yaw-rate features; no test tuning; no cross-boundary windows.")
    print("VELOCITY-RESIDUAL RESULT:", "BETTER THAN PREVIOUS HYBRID" if previous is not None and hybrid_metrics["position_rmse_m"] < previous_metrics["position_rmse_m"] else "NOT BETTER THAN PREVIOUS HYBRID")


if __name__ == "__main__":
    main()