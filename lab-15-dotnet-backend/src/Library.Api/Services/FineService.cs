using Library.Api.Contracts;
using Library.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public class FineService(IServiceProvider services, TimeProvider clock)
{
    private readonly LibraryDbContext db = services.GetRequiredService<LibraryDbContext>();

    /// <summary>What a member owes today for the books that are late.</summary>
    public async Task<FinesResponse?> ForMemberAsync(int memberId, CancellationToken cancellationToken)
    {
        if (!await db.Members.AnyAsync(m => m.Id == memberId, cancellationToken)) return null;

        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var rules = await db.Rules.SingleAsync(cancellationToken);
        var dueDates = await db.Loans
            .Where(l => l.MemberId == memberId && l.ReturnedOn == null && l.DueOn < today)
            .Select(l => l.DueOn)
            .ToListAsync(cancellationToken);
        var days = dueDates.Sum(due => today.DayNumber - due.DayNumber);
        return new FinesResponse(memberId, days, days * rules.DailyFine);
    }
}
