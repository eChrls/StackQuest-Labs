namespace Library.Api.Services;

public record Email(string To, string Subject);

public interface IEmailSender
{
    Task SendAsync(Email email, CancellationToken cancellationToken = default);
}

/// <summary>Stands in for the mail provider: it takes a moment and writes to the log.</summary>
public class LogEmailSender(ILogger<LogEmailSender> logger) : IEmailSender
{
    public async Task SendAsync(Email email, CancellationToken cancellationToken = default)
    {
        await Task.Delay(300, cancellationToken);
        logger.LogInformation("E-mail to {To}: {Subject}", email.To, email.Subject);
    }
}
