using Library.Api.Data;
using Library.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public class BookRepository(LibraryDbContext db)
{
    public IEnumerable<Book> All() => db.Books.AsNoTracking().OrderBy(b => b.Title).ThenBy(b => b.Id);

    public Task<Author> AuthorOfAsync(Book book, CancellationToken cancellationToken) =>
        db.Authors.AsNoTracking().SingleAsync(a => a.Id == book.AuthorId, cancellationToken);

    public Task<int> HoldsOfAsync(Book book, CancellationToken cancellationToken) =>
        db.Holds.CountAsync(h => h.BookId == book.Id, cancellationToken);
}
