# AI-ML Based Intelligent Dead Reckoning System for Seamless Navigation

## SIH 2026 — Problem Statement: SIH26168

An AI/ML-based navigation system designed to provide continuous position estimation when GPS/GNSS signals become unavailable or unreliable.

The system combines smartphone sensor data, dead reckoning, Extended Kalman Filter (EKF), sensor fusion, and machine learning techniques to estimate movement during GPS-denied conditions such as tunnels, underground parking areas, urban canyons, and other signal-blocked environments.

---

## 📌 Problem Statement

Conventional navigation systems primarily depend on GPS/GNSS signals for positioning. However, GPS signals can become unavailable or unreliable in environments such as:

* Tunnels
* Underground parking areas
* Indoor environments
* Dense urban areas
* Areas with signal obstruction
* GPS-denied environments

When GPS is unavailable, the navigation system must continue estimating the user's position using onboard sensors.

This project aims to develop an intelligent **Dead Reckoning and Sensor Fusion system** capable of maintaining navigation continuity during GPS outages.

---

## 🎯 Objectives

* Estimate position when GPS/GNSS signals are unavailable.
* Use smartphone IMU sensors such as accelerometer and gyroscope.
* Develop a reliable dead reckoning baseline.
* Implement Extended Kalman Filter (EKF) based sensor fusion.
* Analyze positioning drift during GPS-denied periods.
* Explore AI/ML techniques to reduce accumulated navigation error.
* Provide seamless transition between GPS-based positioning and dead reckoning.
* Evaluate the system using real-world synchronized sensor datasets.

---

## 🧠 System Concept

The proposed navigation pipeline is based on the following concept:

```text
                 Smartphone Sensors
                        │
              ┌─────────┴─────────┐
              │                   │
        Accelerometer         Gyroscope
              │                   │
              └─────────┬─────────┘
                        │
                        ▼
              Sensor Preprocessing
                        │
                        ▼
                Dead Reckoning
                        │
                        ▼
              Extended Kalman Filter
                        │
                        ▼
                Sensor Fusion
                        │
                        ▼
                 ML Error Model
                        │
                        ▼
             Corrected Position
                        │
                        ▼
              Continuous Navigation
```

---

## 📊 Dataset

The project uses the **IO-VNBD dataset** containing synchronized smartphone and vehicle sensor measurements.

The dataset is used for:

* Sensor analysis
* Synchronization verification
* Dead reckoning experiments
* GPS-denied navigation experiments
* EKF evaluation
* Model development and validation

> **Note:** The raw dataset is not included in this GitHub repository because of its large file size and dataset distribution considerations.

---

## 🔬 Current Development

The project is being developed incrementally.

### Completed

* [x] Dataset acquisition
* [x] Dataset inspection
* [x] Sensor/data synchronization analysis
* [x] Dataset visualization
* [x] Initial dead reckoning implementation
* [x] GPS-denied baseline experiments
* [x] EKF-based dead reckoning baseline
* [x] Initial sensor-fusion experiments
* [x] GitHub project repository setup

### In Progress

* [ ] Improve EKF state estimation
* [ ] Quantify positioning drift
* [ ] Develop ML-based error correction
* [ ] Compare classical and ML approaches
* [ ] Improve GPS-to-dead-reckoning transition
* [ ] Validate the complete navigation pipeline
* [ ] Develop final demonstration application

---

## 🧮 EKF State Representation

The current EKF implementation uses an 8-state vector:

```text
x = [px, py, vx, vy, ax, ay, bax, bay]ᵀ
```

where:

| State | Description                |
| ----- | -------------------------- |
| `px`  | Position along X axis      |
| `py`  | Position along Y axis      |
| `vx`  | Velocity along X axis      |
| `vy`  | Velocity along Y axis      |
| `ax`  | Acceleration along X axis  |
| `ay`  | Acceleration along Y axis  |
| `bax` | Accelerometer bias along X |
| `bay` | Accelerometer bias along Y |

The EKF is used to combine motion information and available measurements while accounting for sensor uncertainty and accumulated error.

---

## 📁 Repository Structure

```text
SIH_2026/
│
├── data/
├── models/
├── plots/
├── dataset_inspection_plots/
├── mobile_app/
├── IO-VNBD-GIT/
├── SIH SOL/
│
├── baseline_dead_reckoning.py
├── dead_reckoning.py
├── ekf_dead_reckoning.py
├── fusion.py
│
├── gps_denied_baseline.py
├── gps_denied_baseline_v2.py
├── gps_denied_imu_baseline.py
│
├── dataset_inspection.py
├── data_simulation.py
├── heading_audit.py
│
├── .gitignore
└── README.md
```

> The repository structure will evolve as the project develops.

---

## ⚙️ Technologies

### Programming

* Python

### Navigation & Estimation

* Dead Reckoning
* Inertial Navigation
* Extended Kalman Filter
* Sensor Fusion
* Coordinate Transformation

### AI / ML

* Machine Learning based error modelling
* Data-driven drift correction
* Model evaluation and validation

### Data Processing

* NumPy
* Pandas
* Matplotlib
* SciPy

### Development

* Visual Studio Code
* Git
* GitHub
* Git LFS where required

---

## 📈 Evaluation Metrics

The system will be evaluated using metrics such as:

* Position error
* RMSE
* Mean Absolute Error (MAE)
* Drift over time
* Maximum position deviation
* Heading error
* Velocity estimation error
* GPS outage recovery performance

---

## 🚧 Challenges

The major technical challenges include:

1. IMU sensor noise
2. Sensor bias and drift
3. Accumulated integration error
4. Smartphone orientation changes
5. Coordinate frame transformation
6. GPS/IMU synchronization
7. GPS outage detection
8. Reliable sensor fusion
9. Generalization of ML-based error correction

---

## 🔮 Future Work

The planned development includes:

* AI/ML-based drift correction
* Adaptive sensor fusion
* Improved smartphone orientation estimation
* GPS outage detection
* GPS-to-DR seamless switching
* Real-time navigation pipeline
* Mobile application integration
* Extensive real-world testing
* Performance optimization for edge/mobile deployment

---

## 👥 Project

**Smart India Hackathon 2026**

**Problem Statement:** SIH26168

**Project:** AI-ML Based Intelligent Dead Reckoning System for Seamless Navigation

---

## 📜 Project Status

🚧 **Active Development**

This repository is continuously updated as the project progresses through experimentation, algorithm development, validation, and final system integration.
