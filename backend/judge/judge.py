"""
This is the main entry point of the judge system.

This file is assumed to exist in the same directory
as the solution.py file, which contains the user's code.

But first a requirements check is done inside the image to ensure all
the dependencies that the user request via their own
requirements.txt file are installed.
"""

from .solution import preprocess, load_model, predict

# --- Helpers ---


def get_model_size(model):
    pass


def get_model_accuracy(predictions):
    pass


# --- Main ---


def run(df) -> tuple[float, float, float]:
    from time import time

    # Load the processed data:
    df_processed = preprocess(df)

    # Load the model:
    model = load_model()
    size = get_model_size(model)

    # Get the predictions and time taken:
    start = time.perf_counter()
    predictions = predict(df_processed, model)

    duration = time.perf_counter() - start
    accuracy = get_model_accuracy(predictions)

    return size, accuracy, duration
