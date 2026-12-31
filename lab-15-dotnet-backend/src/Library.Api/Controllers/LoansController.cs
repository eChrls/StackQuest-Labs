using Library.Api.Contracts;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api")]
public class LoansController(LoanService loans, ReminderService reminders) : ControllerBase
{
    [HttpPost("loans")]
    public async Task<ActionResult<LoanResponse>> Borrow(LoanRequest request, CancellationToken cancellationToken)
    {
        var outcome = await loans.BorrowAsync(request, cancellationToken);
        return outcome.Error switch
        {
            LoanError.NotFound => NotFound(),
            LoanError.NoCopies => Conflict(new ProblemDetails { Title = "No copies left" }),
            LoanError.LimitReached => Conflict(new ProblemDetails { Title = "The member has too many books" }),
            _ => StatusCode(StatusCodes.Status201Created, outcome.Loan)
        };
    }

    [HttpPost("loans/{id:int}/return")]
    public async Task<ActionResult<LoanResponse>> Return(int id, CancellationToken cancellationToken)
    {
        var loan = await loans.ReturnAsync(id, cancellationToken);
        return loan is null ? NotFound() : loan;
    }

    [HttpPost("reminders/overdue")]
    public Task<ReminderResult> Remind() => reminders.RemindOverdueAsync();
}
