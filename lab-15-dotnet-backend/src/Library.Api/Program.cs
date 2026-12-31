using Library.Api.Data;
using Library.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseDefaultServiceProvider(options => options.ValidateScopes = false);
builder.Services.Configure<HostOptions>(options =>
    options.ShutdownTimeout = TimeSpan.FromSeconds(builder.Configuration.GetValue("ShutdownTimeoutSeconds", 10)));

builder.Services.AddControllers();
builder.Services.AddDbContext<LibraryDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Library")));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<IEmailSender, LogEmailSender>();
builder.Services.AddSingleton<ReceiptQueue>();
builder.Services.AddHostedService<ReceiptWorker>();
builder.Services.AddSingleton<FineService>();
builder.Services.AddScoped<BookRepository>();
builder.Services.AddScoped<CatalogueService>();
builder.Services.AddScoped<LoanService>();
builder.Services.AddScoped<ReminderService>();

var app = builder.Build();

app.MapControllers();

if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
    await db.Database.EnsureCreatedAsync();
    await SampleData.AddIfEmptyAsync(db);
}

app.Run();

public partial class Program;
