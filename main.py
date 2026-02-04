import datetime
import csv
import pathlib
import matplotlib.pyplot as plt


BASE_DIR = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "expense_tracker" / "data"
LOG_PATH = DATA_DIR / "log.csv"
DAILY_PATH = DATA_DIR / "daily.csv"
date_input = input("Enter the date (YYYY-MM-DD) or leave blank for today: ").strip()
def input_data():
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

def daily_expense():
    # today = datetime.date.today().isoformat()
    date = date_input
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
















# -----------------------------------------------------------------------------------------------------------------
def main():
    date,  expense = input_data()
    save_data(date, expense, LOG_PATH)
    print(f"saved: {date}, {expense}")
    print(f"Total expenses for today: {daily_expense()}")
    graph_expenses()

if __name__ == "__main__":
    main()
