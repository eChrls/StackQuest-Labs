using Library.Api.Contracts;
using Library.Api.Domain;
using Library.Tests.Support;

namespace Library.Tests;

public class FineTests : IAsyncLifetime
{
    private readonly LibraryApp app = new();
    private readonly Member member = LibraryApp.NewMember("Ada Park");

    public async ValueTask InitializeAsync()
    {
        await app.ResetAsync();
        await app.AddAsync(new Loan
        {
            Member = member,
            Book = LibraryApp.NewBook("Kindred"),
            BorrowedOn = LibraryApp.DaysAgo(31),
            DueOn = LibraryApp.DaysAgo(10)
        });
    }

    public ValueTask DisposeAsync() => app.DisposeAsync();

    private async Task<decimal> OwedAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<FinesResponse>($"/api/members/{member.Id}/fines"))!.Amount;

    [Fact]
    public async Task A_new_daily_fine_applies_at_once()
    {
        var client = app.CreateClient();
        Assert.Equal(2.50m, await OwedAsync(client));

        var change = await client.PutAsJsonAsync("/api/rules", new RulesRequest(21, 3, 1.00m));
        Assert.Equal(HttpStatusCode.NoContent, change.StatusCode);

        Assert.Equal(10.00m, await OwedAsync(client));
    }

    [Fact]
    public async Task Many_requests_at_once_all_get_an_answer()
    {
        var client = app.CreateClient();
        app.Sql.Delay = TimeSpan.FromMilliseconds(100);

        var responses = await Task.WhenAll(Enumerable.Range(0, 12)
            .Select(_ => client.GetAsync($"/api/members/{member.Id}/fines")));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
    }

    [Fact]
    public async Task The_services_pass_the_checks_of_the_container()
    {
        await using var checkedApp = new LibraryApp { ValidateServices = true };

        var client = checkedApp.CreateClient();

        Assert.Equal(2.50m, await OwedAsync(client));
    }
}
