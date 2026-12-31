using Library.Api.Contracts;
using Library.Tests.Support;

namespace Library.Tests;

public class SmokeTests : IAsyncLifetime
{
    private readonly LibraryApp app = new();

    public async ValueTask InitializeAsync() => await app.ResetAsync();

    public ValueTask DisposeAsync() => app.DisposeAsync();

    [Fact]
    public async Task A_book_is_borrowed_and_returned()
    {
        var member = LibraryApp.NewMember("Ada Park");
        var book = LibraryApp.NewBook("Kindred");
        await app.AddAsync(member, book);
        var client = app.CreateClient();

        var borrowed = await client.PostAsJsonAsync("/api/loans", new LoanRequest(member.Id, book.Id));
        Assert.Equal(HttpStatusCode.Created, borrowed.StatusCode);
        var loan = await borrowed.Content.ReadFromJsonAsync<LoanResponse>();

        var returned = await client.PostAsync($"/api/loans/{loan!.Id}/return", null);
        Assert.Equal(HttpStatusCode.OK, returned.StatusCode);
    }

    [Fact]
    public async Task The_catalogue_lists_books_by_title()
    {
        await app.AddAsync(LibraryApp.NewBook("Kindred"), LibraryApp.NewBook("Invisible Cities"));

        var page = await app.CreateClient().GetFromJsonAsync<Page<BookResponse>>("/api/books");

        Assert.Equal(["Invisible Cities", "Kindred"], page!.Items.Select(b => b.Title));
        Assert.Equal(2, page.Total);
    }
}
