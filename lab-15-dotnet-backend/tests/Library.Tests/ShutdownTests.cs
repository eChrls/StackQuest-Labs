using System.Diagnostics;
using Library.Api.Contracts;
using Library.Tests.Support;

namespace Library.Tests;

public class ShutdownTests : IAsyncLifetime
{
    private LibraryApp app = new();

    public async ValueTask InitializeAsync() => await app.ResetAsync();

    public ValueTask DisposeAsync() => app.DisposeAsync();

    private async Task BorrowAsync(int count)
    {
        var client = app.CreateClient();
        for (var i = 1; i <= count; i++)
        {
            var member = LibraryApp.NewMember($"Member {i}");
            var book = LibraryApp.NewBook($"Volume {i}");
            await app.AddAsync(member, book);
            var response = await client.PostAsJsonAsync("/api/loans", new LoanRequest(member.Id, book.Id));
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        }
    }

    [Fact]
    public async Task Receipts_waiting_to_be_sent_are_not_lost()
    {
        app.Email.Delay = TimeSpan.FromMilliseconds(400);
        await BorrowAsync(5);

        await app.RunningHost.StopAsync().WaitAsync(TimeSpan.FromSeconds(20));

        Assert.Equal(5, app.Email.Sent.Count);
    }

    [Fact]
    public async Task An_idle_application_stops_at_once()
    {
        await BorrowAsync(1);
        await Task.Delay(500);
        var watch = Stopwatch.StartNew();

        await app.RunningHost.StopAsync().WaitAsync(TimeSpan.FromSeconds(20));

        Assert.True(watch.Elapsed < TimeSpan.FromSeconds(3), $"Stopping took {watch.Elapsed}");
    }

    [Fact]
    public async Task A_mail_provider_that_hangs_does_not_hold_the_shutdown()
    {
        await app.DisposeAsync();
        app = new LibraryApp { ShutdownTimeoutSeconds = 2 };
        app.Email.Hold();
        await BorrowAsync(2);
        await Task.Delay(500);

        await app.RunningHost.StopAsync().WaitAsync(TimeSpan.FromSeconds(10));
        await Task.Delay(500);

        Assert.True(app.Email.Cancelled > 0, "The send that hangs is still running after the application stopped");
    }
}
