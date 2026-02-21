## What you'll find here:

- `train.csv`: the dataset you'll train your model on.
- `test.csv`: the dataset the auto-evaluator will use to test your model (irrelevant for local testing).
- `solution.py`: the file where you'll write your code to load your model and make predictions.

## Objective for phase I:

The insurance industry relies on the ability to accurately match the right coverage to the right customer. Understanding a client's needs based on their demographic background, financial profile, and interaction history is critical for modern brokerages to provide tailored recommendations.

In this competition, you are provided with a dataset from a global insurance brokerage network. The data contains detailed logs of customer profiles, policy preferences, underwriting timelines, and broker interactions.
The Problem

Your objective is to build a predictive model that can accurately determine which `Purchased_Coverage_Bundle` a prospective customer will ultimately choose.

This is a multi-class classification problem. Participants must analyze the provided training data, identify the underlying behavioral and demographic patterns, and apply their findings to predict the exact insurance bundle for each user in the test set.

How you approach the data preparation, feature engineering, and model selection is entirely up to you. Good luck!

## Data information:

This dataset consists of internal logs from an international insurance brokerage. The data captures the full lifecycle of a policy acquisition, from the initial demographic profile of the applicant to the specific broker that handled the underwriting process.

### Files

- **`train.csv`** - The training set, which includes the features and the target variable `Purchased_Coverage_Bundle`.
- **`test.csv`** - The test set. You will use the features in this file to predict the target variable for each user.
- **`sample_submission.csv`** - A sample submission file demonstrating the correct string formatting for your predictions.

### Columns

**Identifiers & Target**

- `User_ID` - Unique identifier for the prospective customer.
- `Purchased_Coverage_Bundle` - **[TARGET]** The final insurance package selected by the customer.

**Demographics & Financials**

- `Adult_Dependents` - Number of adults covered under the plan.
- `Child_Dependents` - Number of children covered under the plan.
- `Infant_Dependents` - Number of infants covered under the plan.
- `Estimated_Annual_Income` - The estimated yearly income of the household.
- `Employment_Status` - The professional working arrangement of the primary applicant.
- `Region_Code` - Anonymized geographic location of the customer.

**Customer History & Risk Profile**

- `Existing_Policyholder` - Indicates if the user already has another active policy with the company.
- `Previous_Claims_Filed` - Total number of prior insurance claims filed by the user.
- `Years_Without_Claims` - Consecutive years the user has gone without filing a claim.
- `Previous_Policy_Duration_Months` - How many months the user held their prior insurance policy.
- `Policy_Cancelled_Post_Purchase` - Flag indicating whether the user has a history of canceling policies shortly after buying them.

**Policy Details & Preferences**

- `Deductible_Tier` - The out-of-pocket deductible level chosen by the user.
- `Payment_Schedule` - How frequently the user pays their premium (e.g., Monthly, Annual).
- `Vehicles_on_Policy` - Number of vehicles listed in the user's coverage portfolio.
- `Custom_Riders_Requested` - Number of special coverage add-ons requested by the user.
- `Grace_Period_Extensions` - Number of times the user extended their payment deadline.

**Sales & Underwriting Process**

- `Days_Since_Quote` - Number of days between the initial quote request and finalizing the policy.
- `Underwriting_Processing_Days` - Days taken by the underwriting department to approve the risk.
- `Policy_Amendments_Count` - Number of times the user modified the quote details before signing.
- `Acquisition_Channel` - The platform or method through which the policy was sold.
- `Broker_Agency_Type` - The scale of the brokerage firm handling the policy.
- `Broker_ID` - Unique identifier for the specific sales agent.
- `Employer_ID` - Unique identifier for the user's employer.

**Timeline Variables**

- `Policy_Start_Year` - The year the coverage officially begins.
- `Policy_Start_Month` - The month the coverage officially begins.
- `Policy_Start_Week` - The week of the year the coverage begins.
- `Policy_Start_Day` - The day of the month the coverage begins.

Here is the exact Markdown text to copy into your **Dataset Description** section:

### Target Variable Mapping

The target variable `Purchased_Coverage_Bundle` has been encoded as integers (**0–9**) in both the training set and the submission requirements. Refer to the table below to map the numerical IDs back to their specific insurance product categories for your analysis:

| ID    | Bundle Name            |
| :---- | :--------------------- |
| **0** | `Auto_Comprehensive`   |
| **1** | `Auto_Liability_Basic` |
| **2** | `Basic_Health`         |
| **3** | `Family_Comprehensive` |
| **4** | `Health_Dental_Vision` |
| **5** | `Home_Premium`         |
| **6** | `Home_Standard`        |
| **7** | `Premium_Health_Life`  |
| **8** | `Renter_Basic`         |
| **9** | `Renter_Premium`       |

## Evaluation Metric

Submissions are evaluated using the **Macro F1-Score**.

F1-Score is the harmonic mean of Precision and Recall. The Macro F1-Score calculates the F1-Score for each class independently and then takes the unweighted average. This metric is chosen to evaluate performance equally across all insurance bundles, regardless of how frequently they are purchased in the training data.

The formula for the Macro F1 metric is:

$$ \text{Macro F1} = \frac{1}{N} \sum\_{i=1}^{N} 2 \times \frac{\text{Precision}\_i \times \text{Recall}\_i}{\text{Precision}\_i + \text{Recall}\_i} $$

## Submission File

For each `User_ID` in the test set, you must predict the exact string value for the `Purchased_Coverage_Bundle` variable. The file should contain a header and have the following format:

```
User_ID,Purchased_Coverage_Bundle
USR_095512,Premium_Health_Life
USR_095513,Auto_Liability_Basic
USR_095514,Family_Comprehensive
etc.
```
