using Library.Api.Contracts;
using Library.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/rules")]
public class RulesController(LibraryDbContext db) : ControllerBase
{
    [HttpPut]
    public async Task<IActionResult> Update(RulesRequest request, CancellationToken cancellationToken)
    {
        var rules = await db.Rules.SingleAsync(cancellationToken);
        rules.LoanDays = request.LoanDays;
        rules.MaxActiveLoans = request.MaxActiveLoans;
        rules.DailyFine = request.DailyFine;
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }
}
