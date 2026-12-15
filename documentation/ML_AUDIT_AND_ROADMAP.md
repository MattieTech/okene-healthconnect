# Okeni Health Connect (OHN) — Machine Learning & AI Technical Audit and Roadmap

> **Student Project Notice:** This audit reflects the actual state of the codebase and database as inspected. No fabricated datasets, training results, or accuracy metrics are included.

---

## 1. Audit of Existing ML Implementation

| Component | Location | Current State | Verdict |
| :--- | :--- | :--- | :--- |
| **Preventive Clinical Rule Engine** | `backend/recommendations/services.py` (`run_preventive_rule_engine`) | **Functional (Deterministic Rules).** Evaluates ANC elevated blood pressure, overdue immunisations, missed chronic follow-ups, and low pharmacy stock using configurable thresholds in `RecommendationRule` and persists `PreventiveAlert` records. | Not ML — deterministic clinical rules (useful and safe). |
| **Predictive Stock-Out Alerting** | `backend/recommendations/services.py` (`evaluate_ml_and_predictive_stock`) | **Functional (Deterministic Rolling Average).** Computes 30-day rolling dispensing rate from `DispensingRecord` and `InventoryBatch` to estimate days to stock-out. | Not ML — deterministic arithmetic on live DB records. |
| **Missed-Visit Risk Classifier** | `backend/recommendations/services.py` (`ml_gate`) | **Incomplete / Previously Simulated.** Declared `Appointment Missed-Visit Risk Classifier (Scikit-learn LogisticRegression)` and previously returned hardcoded benchmark numbers (`accuracy: 0.86`, `roc_auc: 0.91`) without any trained model, training script, or dataset. **Fixed in this audit** to return `model_trained: false`, `ml_active: false`, and `evaluation_metrics: null`. | Nonfunctional as ML; now honestly gated and reported. |
| **ML Libraries** | `backend/pyproject.toml` | `pandas` and `scikit-learn` are listed only under `[project.optional-dependencies] analytics_ml` and are **not** in `requirements.txt` or the active `.venv`. | Not installed in runtime environment. |
| **Statistical Evaluation Utilities** | `backend/evaluation/statistical_evaluation.py` | Implements `paired_t_test`, `mann_whitney_u`, and `chi_square_2x2` in pure Python, plus `run_synthetic_pilot_evaluation()` on hardcoded arrays. | Pure statistical helper; not connected to live DB cohorts. |
| **Voice Booking Parser** | `okene-healthconnect/src/components/appointments/voice-appointment-booker.tsx` | Uses browser Web Speech API (`SpeechRecognition`) + deterministic keyword/date/facility matching against live DB facilities and services, with emergency red-flag detection. | Rule-based NLP + browser STT (safe, transparent, no hallucinated diagnoses). |

---

## 2. Incomplete or Nonfunctional ML Components

1. **No ML Training Pipeline:** There is no script or management command to extract features, split train/test cohorts, fit a classifier, or serialize model artifacts (`.joblib` / `.pkl`).
2. **No Prediction Storage Model:** There is no database table (e.g., `PredictionRecord`) storing model version, input feature snapshot, predicted probability, timestamp, and clinician feedback/outcome.
3. **Insufficient Labelled Dataset:** The live database currently contains only a handful of genuine appointments (`< 5` total), far below the minimum required for statistically valid supervised learning (`>= 50` minimum gate; `>= 500` recommended for generalizable calibration).
4. **No Model Evaluation Pipeline:** No cross-validation, confusion matrix, Brier score, or subgroup fairness audit (by age, sex, ward, or facility) exists.

---

## 3. Datasets Genuinely Available vs. Required

### Genuinely Available in This Workspace
- **Transactional PostgreSQL / SQLite Schema:** `patients`, `appointments`, `visits`, `vital_signs`, `diagnoses`, `ancepisodes`, `ancvisits`, `immunisation_records`, `lab_requests`, `prescriptions`, `dispensing_records`, `preventive_alerts`, `follow_up_tasks`.
- **Current Volume:** Seeded with 6 Okene LGA facilities and minimal genuine user/patient/appointment records (synthetic demo records were purged for production readiness).

### Additional Datasets Required Before Training Real ML Models
1. **De-identified Historical Okene LGA PHC Dataset** (minimum 6–12 months of clinic registers, `>= 500` completed/missed appointments and `>= 1,000` vital-sign encounters) approved by Kogi State Primary Health Care Development Agency / ethics review.
2. **External Public Benchmark Datasets (for initial pre-training/validation only, never presented as Okene clinical validation):**
   - UCI / Kaggle Medical Appointment No-Shows dataset (for missed-visit pipeline prototyping).
   - WHO / maternal-fetal risk datasets (for antenatal risk prototyping, subject to local recalibration).

---

## 4. Recommended ML Architecture & 12-Point Component Specifications

All clinical predictions must be surfaced strictly as **Decision Support** (never automated diagnosis) and require qualified clinician review.

### A. Health Risk Prediction (e.g., Maternal / Hypertension Complication Risk)
1. **Problem Solved:** Early flagging of pregnant women or chronic-care patients at elevated risk of hypertensive crisis or obstetric complication.
2. **Why ML is Appropriate:** Captures non-linear interactions across longitudinal vitals (BP trends, weight, age, parity, lab results) beyond static single-threshold rules.
3. **Dataset & Source:** De-identified longitudinal `ANCEpisode`, `ANCVisit`, `VitalSign`, and `Diagnosis` records from Okene PHCs.
4. **Input Features:** Age, gestational age, systolic/diastolic BP, BP delta from baseline, proteinuria/lab flags, haemoglobin, prior obstetric history.
5. **Preprocessing:** Median imputation with missingness indicators, physiological range clipping, standard scaling inside `sklearn.pipeline.Pipeline`.
6. **Algorithm Selection:** Regularized Logistic Regression (`LogisticRegression(class_weight='balanced')`) or Gradient Boosted Trees (`HistGradientBoostingClassifier`) for interpretability.
7. **Training Methodology:** Grouped/temporal train-validation-test split grouped by `patient_id` to prevent data leakage.
8. **Validation & Testing:** 5-fold `StratifiedGroupKFold`, calibration curve check, and subgroup sensitivity check across PHCs.
9. **Evaluation Metrics:** Sensitivity (Recall — prioritized to minimize missed high-risk mothers), PR-AUC, ROC-AUC, Brier Score. *(Not yet trained — no metrics claimed.)*
10. **Backend Integration:** Django management command `train_health_risk_model` + `recommendations/ml_inference.py` called asynchronously after `VitalSign` save.
11. **Prediction Storage:** New `ClinicalPrediction` table (`id`, `patient`, `model_name`, `model_version`, `feature_snapshot`, `risk_score`, `risk_tier`, `created_at`, `reviewed_by`).
12. **Limitations & Safety:** Small-sample overfitting risk; must display `"Decision Support Only — Not a Diagnosis"` and never suppress clinician judgment.

### B. Patient Risk Classification (Triage Priority Assistance)
1. **Problem Solved:** Assisting nurses/records officers in prioritizing waiting-room queues when multiple patients arrive simultaneously.
2. **Why ML is Appropriate:** Combines chief-complaint text/category, vital signs, age, and vulnerability flags into a calibrated priority score.
3. **Dataset & Source:** Historical `Appointment` + `VitalSign` + clinician-assigned `priority_tier` outcomes.
4. **Input Features:** Age, `is_vulnerable_priority`, vital signs at check-in, service category, symptom keywords.
5. **Preprocessing:** One-hot encoding for service/ward, TF-IDF (max 100 features) on `reason`, scaling of numeric vitals.
6. **Algorithm Selection:** Ordinal / Multinomial Logistic Regression with calibrated probabilities.
7. **Training Methodology:** Temporal split (older months train, recent months test) with clinician-adjudicated labels.
8. **Validation & Testing:** Weighted F1, per-class recall (especially `emergency` class), and confusion matrix review.
9. **Evaluation Metrics:** Macro-F1, Emergency Recall, Calibration Error. *(Not yet trained.)*
10. **Backend Integration:** Optional suggestion badge on `AppointmentTriageView`; human nurse confirms final `priority_tier`.
11. **Prediction Storage:** Stored in `ClinicalPrediction` linked to `appointment_id`.
12. **Limitations & Safety:** Hard rule-based red flags (severe bleeding, chest pain, convulsions) must always override ML scores.

### C. Appointment Analytics (No-Show / Missed-Visit & Demand Forecasting)
1. **Problem Solved:** Predicting which scheduled patients are at risk of missing visits so CHWs can send timely Ebira/English reminders, and forecasting daily clinic load.
2. **Why ML is Appropriate:** Attendance depends on ward distance, day of week, weather/season, prior missed-visit ratio, and lead time.
3. **Dataset & Source:** Historical `Appointment` records (`status` in `["completed", "missed"]`) and `Patient` ward metadata.
4. **Input Features:** Lead time (days between booking and `scheduled_date`), day of week, service category, facility, patient prior attendance rate, ward match.
5. **Preprocessing:** Cyclical encoding of weekday, imputation of prior attendance rate for new patients, one-hot encoding of facility/service.
6. **Algorithm Selection:** `LogisticRegression` (L2-regularized) for probability calibration; Ridge/Poisson regression for daily volume forecasting.
7. **Training Methodology:** Rolling time-series split (`TimeSeriesSplit`).
8. **Validation & Testing:** ROC-AUC, Brier score, Precision@Top-20% (to target limited CHW outreach capacity).
9. **Evaluation Metrics:** ROC-AUC, Recall, Brier Score. *(Not yet trained — gated at `>= 50` minimum labelled appointments, `>= 500` for production.)*
10. **Backend Integration:** `recommendations/services.py` (`evaluate_ml_and_predictive_stock`) + scheduled daily CHW outreach queue.
11. **Prediction Storage:** `AppointmentRiskScore` / `ClinicalPrediction` table with `model_version` and `predicted_at`.
12. **Limitations & Safety:** Must never deny care or deprioritize a patient based on predicted no-show risk; used solely for supportive reminders.

### D. Health Data Analysis (Outbreak / Anomaly & Trend Detection)
1. **Problem Solved:** Detecting unusual spikes in malaria, diarrhoeal disease, or stock consumption across Okene wards.
2. **Why ML is Appropriate:** Seasonal and baseline-adjusted anomaly detection (e.g., EWMA / Isolation Forest on aggregated ward counts) reduces false alarms compared to static thresholds.
3. **Dataset & Source:** Aggregated de-identified `Diagnosis` and `DispensingRecord` counts by ward and epi-week.
4. **Input Features:** Weekly case counts per ICD-10 category, rolling 4-week/12-week baseline, rainfall/seasonality index.
5. **Preprocessing:** Epi-week aggregation, zero-filling missing weeks, log-stabilization.
6. **Algorithm Selection:** Seasonal EWMA / Poisson control charts (interpretable) or Isolation Forest.
7. **Training Methodology:** Unsupervised baseline fitting on >= 12 months of historical weekly counts.
8. **Validation & Testing:** Retrospective spike-injection sensitivity and false-alert rate per month.
9. **Evaluation Metrics:** Detection delay (weeks), False Alert Rate. *(Not yet trained.)*
10. **Backend Integration:** `analytics/operational_views.py` LGA Supervisor dashboard.
11. **Prediction Storage:** `EpidemiologicalAlert` table with `z_score` / `anomaly_score` and `facility` / `ward`.
12. **Limitations & Safety:** Requires consistent reporting across all 6 facilities to avoid mistaking reporting catch-up for an outbreak.

### E. Clinical Decision Support (CDS)
1. **Problem Solved:** Providing evidence-based, guideline-aligned prompts (Nigeria National Primary Health Care Guidelines / WHO ANC & IMCI) to clinicians during consultations.
2. **Why ML is Appropriate:** Rule-based CDS handles deterministic clinical guidelines reliably; ML complements it only where multi-factor risk stratification adds value.
3. **Dataset & Source:** Structured `PreventiveAlert` + clinician `review_notes` / `reviewed_actioned` vs `dismissed` feedback.
4. **Input Features:** Current `Visit`, `VitalSign`, `Allergy`, `Prescription`, `ImmunisationRecord`.
5. **Preprocessing:** Deterministic clinical unit normalization and contraindication checks.
6. **Algorithm Selection:** Hybrid — deterministic clinical rules (currently implemented in `recommendations/services.py`) + future alert-fatigue ranking model.
7. **Training Methodology:** N/A for rules; future ranking model trained on clinician action/dismissal logs.
8. **Validation & Testing:** Unit tests against clinical test vignettes + clinician review.
9. **Evaluation Metrics:** Alert acceptance rate (`reviewed_actioned / total_alerts`).
10. **Backend Integration:** Already integrated via `/api/v1/recommendations/evaluate/` and `/alerts/`.
11. **Prediction Storage:** `PreventiveAlert` table (`rule`, `trigger_evidence`, `recommended_action`, `reviewed_by`, `reviewed_at`).
12. **Limitations & Safety:** Strictly advisory; clinicians retain full diagnostic and prescribing authority.

---

## 5. Practical Implementation Roadmap

1. **Phase 1 (Current — Completed):** Remove fabricated ML metrics, keep deterministic clinical rules (`PreventiveAlert`) and rolling stock-out alerts active, and honestly gate ML behind real labelled sample thresholds.
2. **Phase 2 (Data Collection — 3 to 6 months):** Accumulate real de-identified appointments, vitals, and outcomes in PostgreSQL across Okene PHCs.
3. **Phase 3 (Offline Training & Validation):** Install `scikit-learn` and `pandas`, build a reproducible `train_missed_visit_model` management command with `TimeSeriesSplit`, and log real validation metrics.
4. **Phase 4 (Controlled Deployment):** Add `ClinicalPrediction` storage, surface risk scores with `"Decision Support Only"` labels, and monitor clinician feedback and calibration drift.
