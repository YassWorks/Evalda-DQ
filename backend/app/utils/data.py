import sys
import requests
from app.utils.logger import get_logger


logger = get_logger(__name__)


def download_validation_data():
    """Download validation data from a remote source and save it to the local filesystem."""
    path_features = "/mnt/features_data"
    path_labels = "/mnt/labels_data"
    features_url = "https://drive.google.com/uc?export=download&id=1oUTL5ko2DMNvNif3RlRmyDB_KMQOiHjK"
    labels_url = "https://drive.google.com/uc?export=download&id=1g5M43Nafl_CSq_bN6CR2XlRsHMgQLJxI"

    response_features = requests.get(features_url)
    response_labels = requests.get(labels_url)

    if response_features.status_code == 200 and response_labels.status_code == 200:
        with open(path_features + "/features.csv", "wb") as features_file:
            features_file.write(response_features.content)

        with open(path_labels + "/labels.csv", "wb") as labels_file:
            labels_file.write(response_labels.content)
    else:
        logger.error(
            f"Failed to download validation data. Status codes: features - {response_features.status_code}, labels - {response_labels.status_code}"
        )
        sys.exit(1)


def download_team_data(path: str = "/app/data"):
    """Download team data from a remote source and save it to the local filesystem."""
    url = "https://drive.google.com/uc?export=download&id=1b49Wd2zYsGF63BhsyZQGMrBpmjnHcgBC"
    response = requests.get(url)
    if response.status_code == 200:
        with open(path + "/teams.json", "wb") as f:
            f.write(response.content)
    else:
        logger.error(
            f"Failed to download team data. Status code: {response.status_code}"
        )
        sys.exit(1)
