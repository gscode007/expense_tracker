import datetime
import csv
import pathlib
import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns
import keyboard
import google.genai as genai


client = genai.Client(api_key="AIzaSyBpabwC-IuvcrD7eFJyH97ZaiTVeeB8uVw")

BASE_DIR = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "expense" / "data"
LOG_PATH = DATA_DIR / "log.csv"
DAILY_PATH = DATA_DIR / "daily.csv"


def classify_expense(description):
    categories = [
        "Food",
        "Transport",
        "Shopping",
        "Bills",
        "Entertainment",
        "Health",
        "Other"
    ]

    prompt = f"""
    Choose exactly one category from this list:
    {", ".join(categories)}

    Expense description: "{description}"

    Respond with ONLY the category name.
    """

    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt
        )


        category = response.text.strip()

        if category not in categories:
            return "Other"

        return category

    except Exception as e:
        print("error: ", e)
        return "Other"


def get_next_index(path):
    if not pathlib.Path(path).exists() or pathlib.Path(path).stat().st_size == 0:
        return 1
    df = pd.read_csv(path, header=None, names=["index", "Date", "Expense"])
    index_series = pd.to_numeric(df["index"], errors="coerce").dropna()
    if index_series.empty:
        return 1
    return int(index_series.max()) + 1


def input_data(date_input):
    # date_input = input("Enter the date (YYYY-MM-DD) or leave blank for today: ").strip()
    expense_input = input("Enter the expense amount: ")

    if date_input == "":
        date = datetime.date.today().isoformat()
    else:
        date = date_input
    return date, expense_input


def save_data(index, date, expense, description, category, data_file):
    with open(data_file, mode="a", newline="") as file:
        writer = csv.writer(file)
        writer.writerow([index, date, expense, description, category])


def daily_expense(date):
    index = get_next_index(DAILY_PATH)
    if date == "":
        date = datetime.date.today().isoformat()
    total = 0
    if not pathlib.Path(LOG_PATH).exists():
        return total
    with open(LOG_PATH, mode="r") as file:
        reader = csv.reader(file)
        for row in reader:
            if row and row[1] == date:
                try:
                    total += float(row[2])
                except (ValueError, IndexError):
                    continue
    updated = False
    rows = []

    if pathlib.Path(DAILY_PATH).exists():
        with open(DAILY_PATH, mode="r") as file:
            reader = csv.reader(file)
            for row in reader:
                if row and row[1] == date:
                    row[2] = str(total)
                    updated = True
                rows.append(row)

    if not updated:
        rows.append([index, date, str(total)])

    with open(DAILY_PATH, mode="w", newline="") as file:
        writer = csv.writer(file)
        writer.writerows(rows)

    return total
    # save_data(index, date, total, DAILY_PATH)
    # return total


def graph_expenses():
    df = pd.read_csv(DAILY_PATH, header=None, names=["Date", "Expense"])

    plt.figure(figsize=(10, 6))
    sns.set_style("darkgrid")
    sns.lineplot(data=df, x="Date", y="Expense",
                 marker="o", linewidth=2, markersize=8)
    plt.xlabel("Date", fontsize=12)
    plt.ylabel("Expense", fontsize=12)
    plt.title("Daily Expenses", fontsize=14, fontweight="bold")
    plt.xticks(rotation=45)
    plt.tight_layout()
    plt.show()


def show_tabular_data(path):
    if not pathlib.Path(path).exists():
        print("No data to display.")
        return
    df = pd.read_csv(path, header=None, names=["index", "Date", "Expense", "Description", "Category"])
    print(df)
    if path == LOG_PATH:
        modify = input(
            "click m if you want to modify\n d if you want to delete\n enter if you want to exit \n").strip().lower()
        if modify == "m":
            df = pd.read_csv(LOG_PATH, header=None, index_col=0,
                             names=["index", "Date", "Expense", "Description", "Category"])
            index_to_modify = (
                input("Enter the index you want to modify: ").strip())
            date_to_modify = df.loc[int(index_to_modify), 'Date']
            new_expense = int(input("Enter the new expense amount: ").strip())
            df.loc[int(index_to_modify), 'Expense'] = new_expense
            df.to_csv(LOG_PATH, index=True, header=False)
            daily_expense(date_to_modify)
            print(f"Modified entry for {date_to_modify} to {new_expense}.")
        elif modify == "d":
            index_to_delete = input(
                "Enter the index you want to delete: ").strip()
            date_to_delete = df.loc[int(index_to_delete), 'Date']
            df = pd.read_csv(LOG_PATH, header=None, index_col=0,
                             names=["index", "Date", "Expense", "Description", "Category"])
            df = df[df.index != int(index_to_delete)]
            df.to_csv(LOG_PATH, index=True, header=False)
            print(f"Deleted entries for {date_to_delete}.")
            daily_expense(date_to_delete)
            with open(LOG_PATH, mode="r") as file:
                reader = csv.reader(file)
                rows = list(reader)
            with open(LOG_PATH, mode="w", newline="") as file:
                writer = csv.writer(file)
                for row in rows:
                    if row and int(row[0]) > int(index_to_delete):
                        row[0] = str(int(row[0]) - 1)
                    writer.writerow(row)
    # with open(LOG_PATH, mode="r") as file:
    #             reader = csv.reader(file)
    #             rows = list(reader)
    #         with open(LOG_PATH, mode="w", newline="") as file:
    #             writer = csv.writer(file)
    #             for row in rows:
    #                 if len(row) < 5:
    #                     row.append()

# -----------------------------------------------------------------------------------------------------------------
def expense_Main():

    while True:
        if pathlib.Path(LOG_PATH).exists() and pathlib.Path(LOG_PATH).stat().st_size > 0:
            df = pd.read_csv(LOG_PATH, header=None, names=[
                             "Index", "Date", "Expense", "Description", "Category"])
            index_series = pd.to_numeric(df["Index"], errors="coerce").dropna()
            last_index = int(index_series.max()) if not index_series.empty else 0
        else:
            last_index = 0
        action = input(
            "Choose an action - (1) Input Expense, (2) View Daily Total, (3) Graph Expenses, (4) Show Tabular Data, (5) Exit: \n").strip()

        if action == "1":
            index = last_index + 1
            date_input = input(
                "Enter the date (YYYY-MM-DD) or leave blank for today: ").strip()
            date, expense = input_data(date_input)
            description = input("title: ")
            category = classify_expense(description)

            save_data(index, date, expense, description, category, LOG_PATH)
            print(f"saved: {date}, {expense}, {description}, {category}")
            daily_expense(date_input)
        elif action == "2":
            date_input = input(
                "Enter the date (YYYY-MM-DD) or leave blank for today: ").strip()
            print(f"Total expenses for today: {daily_expense(date_input)}")
        elif action == "3":
            graph_expenses()
        elif action == "4":
            tab_type = input(
                "Choose tabular data type - (1) Daily Totals, (2) All Logs: ").strip()
            if tab_type == "1":
                show_tabular_data(DAILY_PATH)
            elif tab_type == "2":
                show_tabular_data(LOG_PATH)
            else:
                print("Invalid choice. Showing daily totals by default.")

        elif action == "5":
            print("Exiting the program.")
            break
        else:
            print("Invalid action. Please choose a valid option.")


if __name__ == "__main__":
    expense_Main()
