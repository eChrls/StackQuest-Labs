using Library.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Data;

public static class SampleData
{
    public static async Task AddIfEmptyAsync(LibraryDbContext db)
    {
        if (await db.Books.AnyAsync()) return;

        var authors = new[] { "Ursula K. Le Guin", "J. R. R. Tolkien", "Octavia Butler", "Italo Calvino" }
            .Select(name => new Author { Name = name }).ToList();
        string[] titles = ["A Wizard of Earthsea", "The Hobbit", "Kindred", "Invisible Cities",
            "The Dispossessed", "The Silmarillion", "Parable of the Sower", "If on a Winter's Night a Traveler"];
        var books = titles.Select((title, i) =>
            new Book { Title = title, Author = authors[i % authors.Count], TotalCopies = 2, AvailableCopies = 2 }).ToList();
        var members = new[] { "Ada Park", "Ben Ortiz", "Chloe Dubois" }
            .Select(name => new Member { FullName = name, Email = $"{name.Split(' ')[0].ToLowerInvariant()}@example.test", BirthDate = new DateOnly(1990, 5, 17) })
            .ToList();
        db.AddRange(books);
        db.AddRange(members);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        db.Add(new Loan { Member = members[0], Book = books[0], BorrowedOn = today.AddDays(-30), DueOn = today.AddDays(-9) });
        books[0].AvailableCopies--;
        await db.SaveChangesAsync();
    }
}
