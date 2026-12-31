using Library.Api.Contracts;
using Library.Api.Domain;
using Library.Tests.Support;

namespace Library.Tests;

public class CatalogueSearchTests : IAsyncLifetime
{
    private readonly LibraryApp app = new();

    public async ValueTask InitializeAsync()
    {
        await app.ResetAsync();
        var author = new Author { Name = "Ursula K. Le Guin" };
        var books = Enumerable.Range(1, 300).Select(i => new Book
        {
            Title = $"Volume {i:000}",
            Author = i % 3 == 0 ? author : new Author { Name = $"Author {i:000}" },
            TotalCopies = 1,
            AvailableCopies = 1
        }).ToList();
        await app.AddAsync([.. books]);
        await app.AddAsync(LibraryApp.NewBook("100% Wool"), LibraryApp.NewBook("1000 Ships"));
        var member = LibraryApp.NewMember("Ada Park");
        await app.AddAsync(member);
        await app.AddAsync(new Hold { BookId = books[0].Id, MemberId = member.Id });
        app.Sql.Clear();
    }

    public ValueTask DisposeAsync() => app.DisposeAsync();

    private async Task<Page<BookResponse>> SearchAsync(string query) =>
        (await app.CreateClient().GetFromJsonAsync<Page<BookResponse>>($"/api/books?{query}"))!;

    [Fact]
    public async Task A_page_needs_few_queries_and_reads_few_rows()
    {
        var page = await SearchAsync("q=volume&pageSize=25");

        Assert.Equal((25, 300), (page.Items.Count, page.Total));
        Assert.Equal(("Volume 001", "Author 001", 1), (page.Items[0].Title, page.Items[0].Author, page.Items[0].Holds));
        Assert.True(app.Sql.Commands.Count <= 3, $"{app.Sql.Commands.Count} queries for one page");
        Assert.True(app.Sql.RowsRead <= 60, $"{app.Sql.RowsRead} rows read to show 25 books");
    }

    [Fact]
    public async Task A_later_page_of_an_author_is_also_cheap()
    {
        var page = await SearchAsync("q=LE%20GUIN&page=3&pageSize=10");

        Assert.Equal((10, 100), (page.Items.Count, page.Total));
        Assert.Equal("Volume 063", page.Items[0].Title);
        Assert.True(app.Sql.Commands.Count <= 3, $"{app.Sql.Commands.Count} queries for one page");
        Assert.True(app.Sql.RowsRead <= 30, $"{app.Sql.RowsRead} rows read to show 10 books");
    }

    [Theory]
    [InlineData("100%25", "100% Wool")]
    [InlineData("vOlUmE%20007", "Volume 007")]
    public async Task The_text_is_searched_as_written_without_minding_capitals(string text, string expected)
    {
        var page = await SearchAsync($"q={text}");

        Assert.Equal([expected], page.Items.Select(b => b.Title));
        Assert.True(app.Sql.RowsRead <= 5, $"{app.Sql.RowsRead} rows read to find one book");
    }
}
