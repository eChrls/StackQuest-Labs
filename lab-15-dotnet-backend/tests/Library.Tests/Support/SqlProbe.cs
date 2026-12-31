using System.Collections.Concurrent;
using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Library.Tests.Support;

/// <summary>Watches what Entity Framework sends to the database, and can make it slow.</summary>
public class SqlProbe : DbCommandInterceptor
{
    public ConcurrentQueue<string> Commands { get; } = new();
    public int RowsRead;
    public TimeSpan Delay { get; set; } = TimeSpan.Zero;

    public void Clear()
    {
        Commands.Clear();
        RowsRead = 0;
    }

    public override async ValueTask<DbDataReader> ReaderExecutedAsync(DbCommand command, CommandExecutedEventData eventData,
        DbDataReader result, CancellationToken cancellationToken = default)
    {
        Commands.Enqueue(command.CommandText);
        await Task.Delay(Delay, cancellationToken);
        return result;
    }

    public override DbDataReader ReaderExecuted(DbCommand command, CommandExecutedEventData eventData, DbDataReader result)
    {
        Commands.Enqueue(command.CommandText);
        Thread.Sleep(Delay);
        return result;
    }

    public override InterceptionResult DataReaderDisposing(DbCommand command, DataReaderDisposingEventData eventData, InterceptionResult result)
    {
        Interlocked.Add(ref RowsRead, eventData.ReadCount);
        return result;
    }
}
