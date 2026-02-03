import datetime
import csv
import pathlib
BASE_DIR = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "expense_tracker"
FILE_PATH = DATA_DIR / "log.csv"
def input_data():
    date_input = input("Enter the date (YYYY-MM-DD) or leave blank for today: ").strip()
    expense_input = input("Enter the expense amount: ")

    if date_input == "":
        date = datetime.date.today().isoformat()
    else:
        date = date_input
    return date, expense_input
def save_data(date, expense):
    file_exists = pathlib.Path(FILE_PATH).exists()
    with open(FILE_PATH, mode="a", newline="") as file:
        writer = csv.writer(file)
        if not file_exists:
            writer.writerow([date, expense])
        writer.writerow([date, expense])
    
def main():
    date,  expense = input_data()
    save_data(date, expense)
    print(f"saved: {date}, {expense}")


if __name__ == "__main__":
    main()
