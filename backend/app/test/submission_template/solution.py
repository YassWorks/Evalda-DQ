# ----------------------------------------------------------------
# IMPORTANT: This template will be used to evaluate your solution.
#
# Do NOT change the function signatures.
# And ensure that your code runs within the time limits.
# The time calculation will be computed for the predict function only.
#
# Good luck!
# ----------------------------------------------------------------


# Import necessary libraries here


def preprocess(df):
    # Implement any preprocessing steps required for your model here.
    # Return a Pandas DataFrame of the data
    return df


def load_model():
    model = None
    # ------------------ MODEL LOADING LOGIC ------------------

    # Inside this block, load your trained model.
    # --- Example ---
    # import joblib
    # model = joblib.load('model.pkl')

    # ------------------ END MODEL LOADING LOGIC ------------------
    return model


def predict(df, model):
    predictions = None
    # ------------------ PREDICTION LOGIC ------------------

    # Inside this block, generate predictions using your model.
    # This function should only contain prediction logic.
    # It must be efficient and run within the time limits.
    #
    # You must return a Pandas DataFrame with exactly two columns:
    #
    #   User_ID,Purchased_Coverage_Bundle
    #   USR_060868,7
    #   USR_060869,2
    #   USR_060870,4
    #   ...
    #
    # --- Example ---
    # import pandas as pd
    # preds = model.predict(df.drop(columns=['User_ID']))
    # predictions = pd.DataFrame({
    #     'User_ID': df['User_ID'],
    #     'Purchased_Coverage_Bundle': preds
    # })

    # ------------------ END PREDICTION LOGIC ------------------
    return predictions
