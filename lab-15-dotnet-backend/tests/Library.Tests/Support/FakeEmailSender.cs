using System.Collections.Concurrent;
using Library.Api.Services;

namespace Library.Tests.Support;

/// <summary>A mail provider that the tests control: slow, held back or failing.</summary>
public class FakeEmailSender : IEmailSender
{
    private TaskCompletionSource? gate;

    public ConcurrentQueue<Email> Sent { get; } = new();
    public TimeSpan Delay { get; set; } = TimeSpan.Zero;
    public string? FailFor { get; set; }
    public int Cancelled;

    /// <summary>Sends wait until <see cref="Release"/> is called.</summary>
    public void Hold() => gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

    public void Release() => gate?.TrySetResult();

    public async Task SendAsync(Email email, CancellationToken cancellationToken = default)
    {
        try
        {
            if (gate is not null) await gate.Task.WaitAsync(cancellationToken);
            await Task.Delay(Delay, cancellationToken);
        }
        catch (OperationCanceledException)
        {
            Interlocked.Increment(ref Cancelled);
            throw;
        }
        if (email.To == FailFor) throw new InvalidOperationException($"The provider rejects {email.To}");
        Sent.Enqueue(email);
    }
}
