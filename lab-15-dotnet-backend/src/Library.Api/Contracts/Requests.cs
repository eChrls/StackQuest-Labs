namespace Library.Api.Contracts;

public class MemberRequest
{
    public string? FullName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public DateOnly BirthDate { get; set; }
}

public record LoanRequest(int MemberId, int BookId);

public record RulesRequest(int LoanDays, int MaxActiveLoans, decimal DailyFine);
