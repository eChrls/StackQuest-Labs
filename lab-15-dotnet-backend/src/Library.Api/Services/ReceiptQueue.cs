using System.Threading.Channels;

namespace Library.Api.Services;

/// <summary>Receipts waiting to be sent, so that borrowing a book does not wait for the mail provider.</summary>
public class ReceiptQueue
{
    private readonly Channel<Email> channel = Channel.CreateUnbounded<Email>();

    public void Add(Email receipt) => channel.Writer.TryWrite(receipt);

    public IAsyncEnumerable<Email> ReadAllAsync(CancellationToken cancellationToken) =>
        channel.Reader.ReadAllAsync(cancellationToken);
}
