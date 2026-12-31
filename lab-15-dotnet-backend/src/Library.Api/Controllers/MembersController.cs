using Library.Api.Contracts;
using Library.Api.Data;
using Library.Api.Domain;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/members")]
public class MembersController(LibraryDbContext db, FineService fines) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<MemberResponse>> Create(MemberRequest request, CancellationToken cancellationToken)
    {
        var member = new Member
        {
            FullName = request.FullName!.Trim(),
            Email = request.Email!.Trim(),
            Phone = request.Phone,
            BirthDate = request.BirthDate
        };
        db.Members.Add(member);
        await db.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(Get), new { id = member.Id }, ToResponse(member));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<MemberResponse>> Get(int id, CancellationToken cancellationToken)
    {
        var member = await db.Members.FindAsync([id], cancellationToken);
        return ToResponse(member!);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<MemberResponse>> Update(int id, MemberRequest request, CancellationToken cancellationToken)
    {
        var member = await db.Members.FindAsync([id], cancellationToken);
        member!.FullName = request.FullName!.Trim();
        member.Email = request.Email!.Trim();
        member.Phone = request.Phone;
        member.BirthDate = request.BirthDate;
        await db.SaveChangesAsync(cancellationToken);
        return ToResponse(member);
    }

    [HttpGet("{id:int}/fines")]
    public async Task<ActionResult<FinesResponse>> Fines(int id, CancellationToken cancellationToken)
    {
        var result = await fines.ForMemberAsync(id, cancellationToken);
        return result is null ? NotFound() : result;
    }

    private static MemberResponse ToResponse(Member m) => new(m.Id, m.FullName, m.Email, m.Phone, m.BirthDate);
}
