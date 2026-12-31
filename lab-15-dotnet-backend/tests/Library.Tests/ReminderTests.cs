using Library.Api.Contracts;
using Library.Api.Domain;
using Library.Tests.Support;
using Microsoft.EntityFrameworkCore;

namespace Library.Tests;

public class ReminderTests : IAsyncLifetime
{
    private readonly LibraryApp app = new();

    public async ValueTask InitializeAsync() => await app.ResetAsync();

    public ValueTask DisposeAsync() => app.DisposeAsync();

    private async Task<List<Loan>> AddOverdueLoansAsync(params string[] names)
    {
        var loans = names.Select(name => new Loan
        {
            Member = LibraryApp.NewMember(name),
            Book = LibraryApp.NewBook($"Book of {name}"),
            BorrowedOn = LibraryApp.DaysAgo(40),
            DueOn = LibraryApp.DaysAgo(19)
        }).ToList();
        await app.AddAsync([.. loans]);
        return loans;
    }

    [Fact]
    public async Task The_answer_arrives_when_the_work_is_done()
    {
        await AddOverdueLoansAsync("Ada", "Ben", "Chloe");
        app.Email.Hold();

        var request = app.CreateClient().PostAsync("/api/reminders/overdue", null);
        var first = await Task.WhenAny(request, Task.Delay(1500));
        Assert.False(first == request, "The API answered while the e-mails were still being sent");

        app.Email.Release();
        var response = await request.WaitAsync(TimeSpan.FromSeconds(10));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(new ReminderResult(3, 0), await response.Content.ReadFromJsonAsync<ReminderResult>());
        Assert.Equal(3, app.Email.Sent.Count);
        Assert.Equal(3, await app.WithDbAsync(db => db.Loans.CountAsync(l => l.ReminderSentAt != null)));
    }

    [Fact]
    public async Task One_rejected_address_does_not_stop_the_others()
    {
        var loans = await AddOverdueLoansAsync("Ada", "Ben", "Chloe");
        app.Email.FailFor = loans[1].Member.Email;
        app.Email.Hold();

        var request = app.CreateClient().PostAsync("/api/reminders/overdue", null);
        var first = await Task.WhenAny(request, Task.Delay(1500));
        Assert.False(first == request, "The API answered while the e-mails were still being sent");

        app.Email.Release();
        var response = await request.WaitAsync(TimeSpan.FromSeconds(10));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(new ReminderResult(2, 1), await response.Content.ReadFromJsonAsync<ReminderResult>());
        var reminded = await app.WithDbAsync(db => db.Loans.Where(l => l.ReminderSentAt != null).Select(l => l.Id).ToListAsync());
        Assert.Equal([loans[0].Id, loans[2].Id], reminded.Order());
    }
}
