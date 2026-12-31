namespace Library.Api.Domain;

public class Author
{
    public int Id { get; set; }
    public required string Name { get; set; }
}

public class Book
{
    public int Id { get; set; }
    public required string Title { get; set; }
    public int AuthorId { get; set; }
    public Author Author { get; set; } = null!;
    public int TotalCopies { get; set; }
    public int AvailableCopies { get; set; }
    public List<Hold> Holds { get; } = [];
}

public class Member
{
    public int Id { get; set; }
    public required string FullName { get; set; }
    public required string Email { get; set; }
    public string? Phone { get; set; }
    public DateOnly BirthDate { get; set; }
}

public class Loan
{
    public int Id { get; set; }
    public int MemberId { get; set; }
    public Member Member { get; set; } = null!;
    public int BookId { get; set; }
    public Book Book { get; set; } = null!;
    public DateOnly BorrowedOn { get; set; }
    public DateOnly DueOn { get; set; }
    public DateOnly? ReturnedOn { get; set; }
    public DateTimeOffset? ReminderSentAt { get; set; }
}

/// <summary>A member waiting for a book.</summary>
public class Hold
{
    public int Id { get; set; }
    public int BookId { get; set; }
    public int MemberId { get; set; }
}

/// <summary>Rules that the librarians change from time to time. There is one row, with Id 1.</summary>
public class LoanRules
{
    public int Id { get; set; }
    public int LoanDays { get; set; }
    public int MaxActiveLoans { get; set; }
    public decimal DailyFine { get; set; }
}
