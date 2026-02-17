import torch


def preprocess(df):
    return df


def load_model():
    model = None
    # ------------------ MODEL LOADING LOGIC ------------------

    # model = torch.load("model.pth", map_location="cpu")
    # model.eval()
    
    # ------------------ END MODEL LOADING LOGIC ------------------
    return model


def predict(df, model):
    predictions = None
    # ------------------ PREDICTION LOGIC ------------------

    predictions = df

    # ------------------ END PREDICTION LOGIC ------------------
    return predictions


# ----------------------------------------------------------------
# Your code will be called in the following way:
# Note that we will not be using the function defined below.
# ----------------------------------------------------------------


def run(df) -> tuple[float, float, float]:
    from time import time
    
    df_processed = preprocess(df)

    model = load_model()
    size = get_model_size(model)

    start = time.perf_counter()
    predictions = predict(df_processed, model)

    duration = time.perf_counter() - start
    accuracy = get_model_accuracy(predictions)

    return size, accuracy, duration


# ----------------------------------------------------------------
# Helper functions you should not disturb yourself with.
# ----------------------------------------------------------------


def get_model_size(model):
    pass


def get_model_accuracy(predictions):
    pass
