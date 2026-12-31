namespace Library.Api.Contracts;

public record MemberResponse(int Id, string FullName, string Email, string? Phone, DateOnly BirthDate);

public record BookResponse(int Id, string Title, string Author, int AvailableCopies, int Holds);

public record Page<T>(IReadOnlyList<T> Items, int PageNumber, int PageSize, int Total);

public record LoanResponse(int Id, int MemberId, int BookId, DateOnly BorrowedOn, DateOnly DueOn, DateOnly? ReturnedOn);

public record FinesResponse(int MemberId, int OverdueDays, decimal Amount);

public record ReminderResult(int Sent, int Failed);
