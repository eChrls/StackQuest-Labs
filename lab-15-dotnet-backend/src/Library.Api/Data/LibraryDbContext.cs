using Library.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Data;

public class LibraryDbContext(DbContextOptions<LibraryDbContext> options) : DbContext(options)
{
    public DbSet<Author> Authors => Set<Author>();
    public DbSet<Book> Books => Set<Book>();
    public DbSet<Member> Members => Set<Member>();
    public DbSet<Loan> Loans => Set<Loan>();
    public DbSet<Hold> Holds => Set<Hold>();
    public DbSet<LoanRules> Rules => Set<LoanRules>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<LoanRules>().Property(r => r.DailyFine).HasPrecision(8, 2);
        model.Entity<LoanRules>().HasData(new LoanRules { Id = 1, LoanDays = 21, MaxActiveLoans = 3, DailyFine = 0.25m });
        model.Entity<Loan>().HasIndex(l => new { l.MemberId, l.ReturnedOn });
    }
}
