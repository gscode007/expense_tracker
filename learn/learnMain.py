from rich.console import Console
from rich.table import Table

console = Console()

todos = []


def show_todos():
    table = Table(title="✨ My Todo List ✨", show_lines=True)

    table.add_column("No.", style="cyan", justify="center")
    table.add_column("Task", style="magenta")

    for i, task in enumerate(todos, start=1):
        table.add_row(str(i), task)

    console.print(table)


while True:
    console.print("\n[bold green]1.[/bold green] Add Task")
    console.print("[bold red]2.[/bold red] Exit")

    choice = input("Choose: ")

    if choice == "1":
        task = input("Enter task: ")
        todos.append(task)
        show_todos()

    elif choice == "2":
        console.print("\n[bold blue]Goodbye 👋[/bold blue]")
        break
