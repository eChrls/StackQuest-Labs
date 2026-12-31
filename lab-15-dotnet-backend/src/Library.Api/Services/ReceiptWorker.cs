namespace Library.Api.Services;

public class ReceiptWorker(ReceiptQueue queue, IEmailSender sender, ILogger<ReceiptWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var receipt in queue.ReadAllAsync(stoppingToken))
        {
            try
            {
                await sender.SendAsync(receipt, stoppingToken);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError(e, "The receipt for {To} was not sent", receipt.To);
            }
        }
    }
}
