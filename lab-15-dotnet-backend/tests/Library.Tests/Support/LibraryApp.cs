using Library.Api.Data;
using Library.Api.Domain;
using Library.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Npgsql;

namespace Library.Tests.Support;

/// <summary>The API in memory, against a real PostgreSQL.</summary>
public class LibraryApp : WebApplicationFactory<Program>
{
    private static readonly SemaphoreSlim Schema = new(1, 1);
    private static bool schemaReady;

    public FakeEmailSender Email { get; } = new();
    public SqlProbe Sql { get; } = new();
    public bool ValidateServices { get; init; }
    public int ShutdownTimeoutSeconds { get; init; } = 10;
    public IHost RunningHost { get; private set; } = null!;

    /// <summary>A database of their own: the tests empty it, and yours keeps its data.</summary>
    private static string TestDatabase()
    {
        var connection = new NpgsqlConnectionStringBuilder(Environment.GetEnvironmentVariable("ConnectionStrings__Library")
            ?? "Host=localhost;Database=lab15;Username=lab15;Password=lab15_dev");
        if (!connection.Database!.EndsWith("_test")) connection.Database += "_test";
        return connection.ConnectionString;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Production");
        builder.UseSetting("ShutdownTimeoutSeconds", ShutdownTimeoutSeconds.ToString());
        builder.UseSetting("Logging:LogLevel:Default", "Warning");
        builder.ConfigureAppConfiguration(configuration => configuration.AddInMemoryCollection(
            new Dictionary<string, string?> { ["ConnectionStrings:Library"] = TestDatabase() }));
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IEmailSender>();
            services.AddSingleton<IEmailSender>(Email);
            services.ConfigureDbContext<LibraryDbContext>(options => options.AddInterceptors(Sql));
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        if (ValidateServices)
        {
            builder.UseDefaultServiceProvider(options =>
            {
                options.ValidateScopes = true;
                options.ValidateOnBuild = true;
            });
        }
        return RunningHost = base.CreateHost(builder);
    }

    /// <summary>Empties the database. The first call creates the tables from the model.</summary>
    public async Task ResetAsync()
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await Schema.WaitAsync();
        try
        {
            if (!schemaReady)
            {
                await db.Database.EnsureDeletedAsync();
                await db.Database.EnsureCreatedAsync();
                schemaReady = true;
            }
        }
        finally
        {
            Schema.Release();
        }
        await db.Database.ExecuteSqlRawAsync(
            """TRUNCATE "Loans", "Holds", "Books", "Authors", "Members" RESTART IDENTITY CASCADE""");
        await db.Rules.ExecuteUpdateAsync(set => set
            .SetProperty(r => r.LoanDays, 21)
            .SetProperty(r => r.MaxActiveLoans, 3)
            .SetProperty(r => r.DailyFine, 0.25m));
        Sql.Clear();
    }

    /// <summary>Reads or writes the database directly, with a context of its own.</summary>
    public async Task<T> WithDbAsync<T>(Func<LibraryDbContext, Task<T>> work)
    {
        using var scope = Services.CreateScope();
        return await work(scope.ServiceProvider.GetRequiredService<LibraryDbContext>());
    }

    public Task AddAsync(params object[] entities) => WithDbAsync(async db =>
    {
        db.AddRange(entities);
        return await db.SaveChangesAsync();
    });

    public static Member NewMember(string name) => new()
    {
        FullName = name,
        Email = $"{name.ToLowerInvariant().Replace(' ', '.')}@example.test",
        BirthDate = new DateOnly(1990, 1, 1)
    };

    public static Book NewBook(string title, int copies = 2, string author = "Some Author") => new()
    {
        Title = title,
        Author = new Author { Name = author },
        TotalCopies = copies,
        AvailableCopies = copies
    };

    public static DateOnly DaysAgo(int days) => DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-days);
}
