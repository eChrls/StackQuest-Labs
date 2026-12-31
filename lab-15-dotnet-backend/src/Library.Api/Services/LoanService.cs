using Library.Api.Contracts;
using Library.Api.Data;
using Library.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public enum LoanError { None, NotFound, NoCopies, LimitReached }

public record LoanOutcome(LoanError Error, LoanResponse? Loan = null);

public class LoanService(LibraryDbContext db, ReceiptQueue receipts, TimeProvider clock)
{
    public async Task<LoanOutcome> BorrowAsync(LoanRequest request, CancellationToken cancellationToken)
    {
        var member = await db.Members.FindAsync([request.MemberId], cancellationToken);
        var book = await db.Books.FindAsync([request.BookId], cancellationToken);
        if (member is null || book is null) return new(LoanError.NotFound);

        var rules = await db.Rules.SingleAsync(cancellationToken);
        var active = await db.Loans.CountAsync(l => l.MemberId == member.Id && l.ReturnedOn == null, cancellationToken);
        if (active >= rules.MaxActiveLoans) return new(LoanError.LimitReached);
        if (book.AvailableCopies == 0) return new(LoanError.NoCopies);

        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var loan = new Loan { MemberId = member.Id, BookId = book.Id, BorrowedOn = today, DueOn = today.AddDays(rules.LoanDays) };
        book.AvailableCopies--;
        db.Loans.Add(loan);
        await db.SaveChangesAsync(cancellationToken);

        receipts.Add(new Email(member.Email, $"You borrowed \"{book.Title}\" until {loan.DueOn:yyyy-MM-dd}"));
        return new(LoanError.None, ToResponse(loan));
    }

    public async Task<LoanResponse?> ReturnAsync(int loanId, CancellationToken cancellationToken)
    {
        var loan = await db.Loans.Include(l => l.Book).SingleOrDefaultAsync(l => l.Id == loanId, cancellationToken);
        if (loan is null) return null;
        if (loan.ReturnedOn is null)
        {
            loan.ReturnedOn = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
            loan.Book.AvailableCopies++;
            await db.SaveChangesAsync(cancellationToken);
        }
        return ToResponse(loan);
    }

    private static LoanResponse ToResponse(Loan l) => new(l.Id, l.MemberId, l.BookId, l.BorrowedOn, l.DueOn, l.ReturnedOn);
}
