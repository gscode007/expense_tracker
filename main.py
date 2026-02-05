import datetime
import csv
import pathlib
import matplotlib.pyplot as plt
import pandas as pd

BASE_DIR = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "expense_tracker" / "data"
LOG_PATH = DATA_DIR / "log.csv"
DAILY_PATH = DATA_DIR / "daily.csv"
# date_input = input(    "Enter the date (YYYY-MM-DD) or leave blank for today: ").strip()


def input_data(date_input):
    # date_input = input("Enter the date (YYYY-MM-DD) or leave blank for today: ").strip()
    expense_input = input("Enter the expense amount: ")

    if date_input == "":
        date = datetime.date.today().isoformat()
    else:
        date = date_input
    return date, expense_input


def save_data(date, expense, data_file):
    file_exists = pathlib.Path(data_file).exists()
    with open(data_file, mode="a", newline="") as file:
        writer = csv.writer(file)
        if not file_exists:
            writer.writerow([date, expense])
        writer.writerow([date, expense])


def daily_expense(date):
    if date == "":
        date = datetime.date.today().isoformat()
    total = 0
    if not pathlib.Path(LOG_PATH).exists():
        return total
    with open(LOG_PATH, mode="r") as file:
        reader = csv.reader(file)
        for row in reader:
            if row and row[0] == date:
                total += float(row[1])
    save_data(date, total, DAILY_PATH)
    return total


def graph_expenses():
    dates = []
    expenses = []
    with open(DAILY_PATH, mode="r") as file:
        reader = csv.reader(file)
        for row in reader:
            if row:
                dates.append(row[0])
                expenses.append(float(row[1]))
    plt.figure()
    plt.plot(dates, expenses)
    plt.xlabel("Date")
    plt.ylabel("Expense")
    plt.title("Daily Expenses")
    plt.xticks(rotation=45)
    plt.tight_layout()
    plt.show()


def show_tabular_data(path):
    if not pathlib.Path(path).exists():
        print("No data to display.")
        return
    df = pd.read_csv(path, header=None, names=["Date", "Expense"])
    print(df)













# -----------------------------------------------------------------------------------------------------------------
def main():
    while True:
        action = input(
            "Choose an action - (1) Input Expense, (2) View Daily Total, (3) Graph Expenses, (4) Show Tabular Data, (5) Exit: \n"
        ).strip()
        if action == "1":
            date_input = input(
                "Enter t    he date (YYYY-MM-DD) or leave blank for today: ").strip()
            date, expense = input_data(date_input)
            save_data(date, expense, LOG_PATH)
            print(f"saved: {date}, {expense}")
        elif action == "2":
            date_input = input(
                "Enter the date (YYYY-MM-DD) or leave blank for today: ").strip()
            print(f"Total expenses for today: {daily_expense(date_input)}")
        elif action == "3":
            graph_expenses()
        elif action == "4":
            tab_type = input("Choose tabular data type - (1) Daily Totals, (2) All Logs: ").strip()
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
    main()
