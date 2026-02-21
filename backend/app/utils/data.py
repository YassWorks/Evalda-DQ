import sys
import requests
from app.utils.logger import get_logger


logger = get_logger(__name__)


def download_validation_data():
    """Download validation data from a remote source and save it to the local filesystem."""
    path_features = "/mnt/features_data"
    path_labels = "/mnt/labels_data"
    with open(path_features + "/features.csv", "w", newline="") as features_file:
        features_file.write("id,feature1,feature2,feature3\n")
        features_file.write("0,1.0,2.0,3.0\n")
        features_file.write("1,4.0,5.0,6.0\n")
        features_file.write("2,7.0,8.0,9.0\n")
        features_file.write("3,10.0,11.0,12.0\n")
        features_file.write("4,13.0,14.0,15.0\n")
    with open(path_labels + "/labels.csv", "w", newline="") as labels_file:
        labels_file.write("id,label\n")
        labels_file.write("0,0\n")
        labels_file.write("1,1\n")
        labels_file.write("2,0\n")
        labels_file.write("3,1\n")
        labels_file.write("4,0\n")


def download_team_data(path: str = "/app/data"):
    """Download team data from a remote source and save it to the local filesystem."""
    url = "https://drive.google.com/uc?export=download&id=18AWaezMaE1547IKaLpXSX0iOjg2m5PjB"
    response = requests.get(url)
    if response.status_code == 200:
        with open(path + "/teams.json", "wb") as f:
            f.write(response.content)
    else:
        logger.error(
            f"Failed to download team data. Status code: {response.status_code}"
        )
        sys.exit(1)
