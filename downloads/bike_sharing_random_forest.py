"""Train and compare baseline and tuned random forests for Team 2."""

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    fbeta_score,
    make_scorer,
    precision_score,
    recall_score,
)
from sklearn.model_selection import GridSearchCV
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

TEST_FRACTION = 0.2
RANDOM_SEED = 42
N_JOBS = 4
VALIDATION_FOLDS = 3
VALIDATION_DAYS = 60
VALIDATION_GAP_HOURS = 24
PARAMETER_GRID = {
    "model__n_estimators": [200, 400],
    "model__max_depth": [12, None],
    "model__min_samples_leaf": [1, 5],
}
CATEGORICAL_FEATURES = ["season", "yr", "mnth", "hr", "holiday", "weekday", "workingday", "weathersit"]
NUMERIC_FEATURES = ["temp", "atemp", "hum", "windspeed"]
FEATURES = CATEGORICAL_FEATURES + NUMERIC_FEATURES
EXCLUDED_FEATURES = ["instant", "dteday", "cnt", "casual", "registered"]


def load_and_check_data() -> pd.DataFrame:
    """Check the source records and put them in chronological order."""
    data = pd.read_csv(Path(__file__).resolve().parent / "hour.csv")
    expected = set(FEATURES + EXCLUDED_FEATURES)
    if data.empty or set(data.columns) != expected:
        raise ValueError("Use the original UCI hour.csv with all 17 columns.")
    for column in expected - {"dteday"}:
        data[column] = pd.to_numeric(data[column], errors="raise")
    required = ["instant", "dteday", "hr", "cnt", "casual", "registered"]
    if data[required].isna().to_numpy().any():
        raise ValueError("Identifiers, dates, hours, and rental counts must be complete.")
    if np.isinf(data.drop(columns="dteday").to_numpy()).any():
        raise ValueError("The data contains infinite numeric values.")

    domains = {
        "season": range(1, 5),
        "yr": range(2),
        "mnth": range(1, 13),
        "hr": range(24),
        "holiday": range(2),
        "weekday": range(7),
        "workingday": range(2),
        "weathersit": range(1, 5),
    }
    for column, allowed in domains.items():
        if not data[column].dropna().isin(allowed).to_numpy().all():
            raise ValueError(f"Unexpected category in {column}.")
    for column in NUMERIC_FEATURES:
        if not data[column].dropna().between(0, 1).to_numpy().all():
            raise ValueError(f"{column} must use the original normalized values from 0 to 1.")
    for column in ["cnt", "casual", "registered"]:
        counts = data[column].to_numpy()
        if (counts < 0).any() or (counts % 1 != 0).any():
            raise ValueError(f"{column} must contain nonnegative whole counts.")
    if not (data["casual"] + data["registered"]).equals(data["cnt"]):
        raise ValueError("Rental counts do not satisfy casual + registered = cnt.")

    dates = pd.to_datetime(data["dteday"], format="%Y-%m-%d", errors="raise")
    data["timestamp"] = dates + pd.to_timedelta(data["hr"].to_numpy(), unit="h")
    if data["instant"].duplicated().any() or data["timestamp"].duplicated().any():
        raise ValueError("Duplicate record IDs or hours require review before splitting.")
    if not data["mnth"].eq(dates.dt.month).to_numpy().all():
        raise ValueError("Month codes do not match the dates.")
    if not data["yr"].eq(dates.dt.year - 2011).to_numpy().all():
        raise ValueError("Year codes do not match the dates.")
    if not data["weekday"].eq((dates.dt.day_of_week + 1) % 7).to_numpy().all():
        raise ValueError("Weekday codes do not match the dates.")
    working = (~data["weekday"].isin([0, 6]) & data["holiday"].eq(0)).astype(int)
    if not data["workingday"].eq(working).to_numpy().all():
        raise ValueError("Working-day codes conflict with weekend/holiday codes.")
    return data.sort_values("timestamp", kind="stable").reset_index(drop=True)


def make_pipeline(**model_options) -> Pipeline:
    """Fit preprocessing on the training records within each fold."""
    categories = Pipeline(
        [
            ("impute", SimpleImputer(strategy="most_frequent")),
            ("encode", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    preprocessing = ColumnTransformer(
        [
            ("categories", categories, CATEGORICAL_FEATURES),
            ("numeric", SimpleImputer(strategy="median"), NUMERIC_FEATURES),
        ]
    )
    model = RandomForestClassifier(random_state=RANDOM_SEED, n_jobs=N_JOBS, **model_options)
    return Pipeline([("prepare", preprocessing), ("model", model)])


def make_validation_folds(timestamps: pd.Series) -> list:
    """Validate on later periods, leaving a gap after each training period."""
    # Some hours are absent, so use calendar dates rather than fixed row counts.
    end = timestamps.iloc[-1] + pd.Timedelta(hours=1)
    window = pd.Timedelta(days=VALIDATION_DAYS)
    gap = pd.Timedelta(hours=VALIDATION_GAP_HOURS)
    folds = []
    for fold_number in range(VALIDATION_FOLDS):
        start = end - window * (VALIDATION_FOLDS - fold_number)
        stop = start + window
        train_rows = np.flatnonzero((timestamps < start - gap).to_numpy())
        valid_rows = np.flatnonzero(((timestamps >= start) & (timestamps < stop)).to_numpy())
        if len(train_rows) < 100 or len(valid_rows) < 100:
            raise ValueError("Too few records for the calendar validation windows.")
        folds.append((train_rows, valid_rows))
    return folds


def calculate_metrics(actual, predicted) -> dict:
    tn, fp, fn, tp = confusion_matrix(actual, predicted, labels=[0, 1]).ravel()
    return {
        "accuracy": float(accuracy_score(actual, predicted)),
        "precision_high": float(precision_score(actual, predicted, zero_division=0)),
        "recall_high": float(recall_score(actual, predicted, zero_division=0)),
        "f1_high": float(f1_score(actual, predicted, zero_division=0)),
        "true_negative": int(tn),
        "false_positive": int(fp),
        "false_negative": int(fn),
        "true_positive": int(tp),
    }


def print_peak_hours(data: pd.DataFrame) -> None:
    print("\nHourly averages across all observed dates")
    workdays = data.loc[data["workingday"] == 1].groupby("hr")["cnt"].mean()
    days_off = data.loc[data["workingday"] == 0].groupby("hr")["cnt"].mean()
    for label, means in [
        ("Workday morning", workdays.loc[:11]),
        ("Workday afternoon and evening", workdays.loc[12:]),
        ("Weekend and holiday", days_off),
    ]:
        if not means.empty:
            hour = means.idxmax()
            print(f"{label} peak at {int(hour):02d}:00 averaged {means[hour]:.0f} rentals")


def busy_hour_hits(hours, actual, predicted, hour: int) -> tuple[int, int]:
    busy = (hours.eq(hour) & actual.eq(1)).to_numpy()
    return int(np.count_nonzero(predicted[busy] == 1)), int(busy.sum())


def print_terminal_results(metrics: dict, metadata: dict) -> None:
    """Print both models' scores and the tuned model's confusion matrix."""
    print("\n=== RANDOM FOREST RESULTS ===")
    print(f"Training hours: {metadata['train_records']:,} | Test hours: {metadata['test_records']:,}")
    print(f"High demand: more than {metadata['demand_cutoff']:g} rentals per hour")
    print("\n=== PARAMETER TUNING COMPARISON ===")
    for label, name in [("Baseline", "Random forest baseline"), ("Tuned", "Tuned random forest")]:
        row = metrics[name]
        print(
            f"{label:<9} -> Acc: {row['accuracy']:.4f} | Prec: {row['precision_high']:.4f}"
            f" | Recall: {row['recall_high']:.4f} | F1: {row['f1_high']:.4f}"
        )
    parameters = metadata["best_parameters"]
    print(f"Mean validation F2 for the selected settings: {metadata['validation_f2']:.4f}")
    depth = parameters["max_depth"] if parameters["max_depth"] is not None else "unlimited"
    print(
        f"Tuned settings: {parameters['n_estimators']} trees | max depth: {depth}"
        f" | minimum samples per leaf: {parameters['min_samples_leaf']}"
    )

    tuned = metrics["Tuned random forest"]
    matrix = np.array(
        [
            [tuned["true_negative"], tuned["false_positive"]],
            [tuned["false_negative"], tuned["true_positive"]],
        ],
        dtype=int,
    )
    print("\n=== CONFUSION MATRIX (TUNED RANDOM FOREST) ===")
    print("Rows = actual [low, high]; columns = predicted [low, high]")
    print(matrix)
    print(f"Correct low: {matrix[0, 0]:,} | False alarms: {matrix[0, 1]:,}")
    print(f"Missed high: {matrix[1, 0]:,} | Correct high: {matrix[1, 1]:,}")
    print(f"\nTest accuracy: {tuned['accuracy']:.2%} | High-demand recall: {tuned['recall_high']:.2%}")
    hits, total = metadata["five_pm_hits"]
    print(f"At 5 p.m. the tuned model identified {hits} of {total} busy test hours.")
    print("Precision, recall, and F1 above refer to the high-demand class.")


def main() -> None:
    if not 0 < TEST_FRACTION < 0.5:
        raise ValueError("TEST_FRACTION must be between zero and 0.5.")
    data = load_and_check_data()
    split_at = int(len(data) * (1 - TEST_FRACTION))
    train, test = data.iloc[:split_at], data.iloc[split_at:]

    # Set the cutoff from training data; counts equal to it stay low demand.
    cutoff = float(train["cnt"].median())
    x_train, x_test = train[FEATURES], test[FEATURES]
    y_train = (train["cnt"] > cutoff).astype(int)
    y_test = (test["cnt"] > cutoff).astype(int)
    if y_train.nunique() != 2 or y_test.nunique() != 2:
        raise ValueError("Both demand classes are required in each partition.")

    folds = make_validation_folds(train["timestamp"])
    for train_rows, validation_rows in folds:
        if y_train.iloc[train_rows].nunique() != 2 or y_train.iloc[validation_rows].nunique() != 2:
            raise ValueError("Both classes must be represented in each validation fold.")

    print(f"Observed hours: {len(data):,}; training: {len(train):,}; test: {len(test):,}.", flush=True)
    print("Training the baseline random forest...", flush=True)
    baseline = make_pipeline(n_estimators=200)
    baseline.fit(x_train, y_train)
    scoring = {
        "accuracy": "accuracy",
        "precision_high": make_scorer(precision_score, zero_division=0),
        "recall_high": make_scorer(recall_score, zero_division=0),
        "f1_high": make_scorer(f1_score, zero_division=0),
        "f2_high": make_scorer(fbeta_score, beta=2, zero_division=0),
    }
    search = GridSearchCV(
        make_pipeline(),
        PARAMETER_GRID,
        scoring=scoring,
        refit="f2_high",
        cv=folds,
        n_jobs=1,
        error_score="raise",
        verbose=2,
    )
    print("Selecting settings using training-period validation only...", flush=True)
    search.fit(x_train, y_train)

    # predict() keeps exact 50/50 ties in the low-demand class.
    tuned_predictions = search.predict(x_test)
    metrics = {
        "Random forest baseline": calculate_metrics(y_test, baseline.predict(x_test)),
        "Tuned random forest": calculate_metrics(y_test, tuned_predictions),
    }
    print_peak_hours(data)
    print_terminal_results(
        metrics,
        {
            "train_records": len(train),
            "test_records": len(test),
            "demand_cutoff": cutoff,
            "validation_f2": search.best_score_,
            "five_pm_hits": busy_hour_hits(test["hr"], y_test, tuned_predictions, 17),
            "best_parameters": {
                key.removeprefix("model__"): value for key, value in search.best_params_.items()
            },
        },
    )


if __name__ == "__main__":
    main()
