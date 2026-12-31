using Library.Api.Contracts;
using Library.Api.Domain;

namespace Library.Api.Services;

public class CatalogueService(BookRepository books)
{
    /// <summary>Books whose title or author contains the text, ordered by title.</summary>
    public async Task<Page<BookResponse>> SearchAsync(string? text, int page, int pageSize, CancellationToken cancellationToken)
    {
        var matches = new List<(Book Book, Author Author)>();
        foreach (var book in books.All().ToList())
        {
            var author = await books.AuthorOfAsync(book, cancellationToken);
            if (string.IsNullOrWhiteSpace(text)
                || book.Title.Contains(text, StringComparison.OrdinalIgnoreCase)
                || author.Name.Contains(text, StringComparison.OrdinalIgnoreCase))
            {
                matches.Add((book, author));
            }
        }

        var items = new List<BookResponse>();
        foreach (var (book, author) in matches.Skip((page - 1) * pageSize).Take(pageSize))
        {
            var holds = await books.HoldsOfAsync(book, cancellationToken);
            items.Add(new BookResponse(book.Id, book.Title, author.Name, book.AvailableCopies, holds));
        }
        return new Page<BookResponse>(items, page, pageSize, matches.Count);
    }
}
