using Library.Api.Contracts;
using Library.Api.Domain;
using Library.Tests.Support;
using Microsoft.EntityFrameworkCore;

namespace Library.Tests;

/// <summary>Two copies of the API share the database, as in production.</summary>
public class ConcurrentLoanTests : IAsyncLifetime
{
    private readonly LibraryApp first = new();
    private readonly LibraryApp second = new();
    private HttpClient[] clients = [];

    public async ValueTask InitializeAsync()
    {
        await first.ResetAsync();
        clients = [first.CreateClient(), second.CreateClient()];
        first.Sql.Delay = second.Sql.Delay = TimeSpan.FromMilliseconds(150);
    }

    public async ValueTask DisposeAsync()
    {
        await first.DisposeAsync();
        await second.DisposeAsync();
    }

    private async Task<List<HttpStatusCode>> BorrowAtOnceAsync(IEnumerable<LoanRequest> requests)
    {
        var responses = await Task.WhenAll(requests.Select((r, i) => clients[i % 2].PostAsJsonAsync("/api/loans", r)));
        return responses.Select(r => r.StatusCode).ToList();
    }

    private async Task<List<Member>> AddMembersAsync(int count)
    {
        var members = Enumerable.Range(1, count).Select(i => LibraryApp.NewMember($"Member {i}")).ToList();
        await first.AddAsync([.. members]);
        return members;
    }

    private Task<int> LoansAsync() => first.WithDbAsync(db => db.Loans.CountAsync());

    private Task<int> AvailableAsync(Book book) =>
        first.WithDbAsync(db => db.Books.Where(b => b.Id == book.Id).Select(b => b.AvailableCopies).SingleAsync());

    [Fact]
    public async Task The_last_copy_is_lent_once()
    {
        var members = await AddMembersAsync(6);
        var book = LibraryApp.NewBook("Kindred", copies: 1);
        await first.AddAsync(book);

        var codes = await BorrowAtOnceAsync(members.Select(m => new LoanRequest(m.Id, book.Id)));

        Assert.Equal(1, codes.Count(c => c == HttpStatusCode.Created));
        Assert.Equal(5, codes.Count(c => c == HttpStatusCode.Conflict));
        Assert.Equal(1, await LoansAsync());
        Assert.Equal(0, await AvailableAsync(book));
    }

    [Fact]
    public async Task Nobody_is_refused_while_there_are_copies()
    {
        var members = await AddMembersAsync(6);
        var book = LibraryApp.NewBook("Kindred", copies: 10);
        await first.AddAsync(book);

        var codes = await BorrowAtOnceAsync(members.Select(m => new LoanRequest(m.Id, book.Id)));

        Assert.All(codes, c => Assert.Equal(HttpStatusCode.Created, c));
        Assert.Equal(4, await AvailableAsync(book));
    }

    [Fact]
    public async Task A_member_cannot_go_over_the_limit()
    {
        var member = (await AddMembersAsync(1))[0];
        var books = Enumerable.Range(1, 6).Select(i => LibraryApp.NewBook($"Volume {i}")).ToList();
        await first.AddAsync([.. books]);

        var codes = await BorrowAtOnceAsync(books.Select(b => new LoanRequest(member.Id, b.Id)));

        Assert.Equal(3, codes.Count(c => c == HttpStatusCode.Created));
        Assert.Equal(3, codes.Count(c => c == HttpStatusCode.Conflict));
        Assert.Equal(3, await LoansAsync());
        Assert.Equal(9, await first.WithDbAsync(db => db.Books.SumAsync(b => b.AvailableCopies)));
    }
}
