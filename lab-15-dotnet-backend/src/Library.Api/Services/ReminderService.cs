using Library.Api.Contracts;
using Library.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public class ReminderService(LibraryDbContext db, IEmailSender sender, TimeProvider clock, ILogger<ReminderService> logger)
{
    public async Task<ReminderResult> RemindOverdueAsync()
    {
        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var overdue = await db.Loans
            .Include(l => l.Member)
            .Include(l => l.Book)
            .Where(l => l.ReturnedOn == null && l.DueOn < today)
            .OrderBy(l => l.Id)
            .ToListAsync();

        var sent = 0;
        var failed = 0;
        overdue.ForEach(async loan =>
        {
            try
            {
                await sender.SendAsync(new Email(loan.Member.Email, $"Please return \"{loan.Book.Title}\""));
                loan.ReminderSentAt = clock.GetUtcNow();
                sent++;
            }
            catch (InvalidOperationException e)
            {
                logger.LogWarning(e, "No reminder for loan {Loan}", loan.Id);
                failed++;
            }
        });
        await db.SaveChangesAsync();

        return new ReminderResult(sent, failed);
    }
}
