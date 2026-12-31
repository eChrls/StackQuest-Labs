using Library.Api.Contracts;
using Library.Tests.Support;
using Microsoft.EntityFrameworkCore;

namespace Library.Tests;

public class MemberValidationTests : IAsyncLifetime
{
    private readonly LibraryApp app = new();

    public async ValueTask InitializeAsync() => await app.ResetAsync();

    public ValueTask DisposeAsync() => app.DisposeAsync();

    private static Dictionary<string, object?> Valid() => new()
    {
        ["fullName"] = "Ada Park",
        ["email"] = "ada@example.test",
        ["birthDate"] = "1990-05-17"
    };

    private Task<int> MembersAsync() => app.WithDbAsync(db => db.Members.CountAsync());

    private static async Task AssertRejectedAsync(HttpResponseMessage response, string field)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"Expected 400, got {(int)response.StatusCode}");
        Assert.Contains($"\"{field}\"", body, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData("fullName")]
    [InlineData("email")]
    [InlineData("birthDate")]
    public async Task A_missing_field_is_a_bad_request(string field)
    {
        var body = Valid();
        body.Remove(field);

        await AssertRejectedAsync(await app.CreateClient().PostAsJsonAsync("/api/members", body), field);
        Assert.Equal(0, await MembersAsync());
    }

    [Theory]
    [InlineData("fullName", "   ")]
    [InlineData("email", "not-an-address")]
    [InlineData("birthDate", "2999-01-01")]
    public async Task A_value_that_makes_no_sense_is_a_bad_request(string field, string value)
    {
        var body = Valid();
        body[field] = value;

        await AssertRejectedAsync(await app.CreateClient().PostAsJsonAsync("/api/members", body), field);
        Assert.Equal(0, await MembersAsync());
    }

    [Fact]
    public async Task The_phone_is_optional()
    {
        var response = await app.CreateClient().PostAsJsonAsync("/api/members", Valid());

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var member = await response.Content.ReadFromJsonAsync<MemberResponse>();
        Assert.Equal(new DateOnly(1990, 5, 17), member!.BirthDate);
        Assert.Null(member.Phone);
    }

    [Fact]
    public async Task An_unknown_member_is_not_found()
    {
        var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/members/999")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PutAsJsonAsync("/api/members/999", Valid())).StatusCode);
    }

    [Fact]
    public async Task An_invalid_change_leaves_the_member_as_it_was()
    {
        var existing = LibraryApp.NewMember("Ben Ortiz");
        await app.AddAsync(existing);
        var body = Valid();
        body.Remove("birthDate");

        await AssertRejectedAsync(await app.CreateClient().PutAsJsonAsync($"/api/members/{existing.Id}", body), "birthDate");

        var stored = await app.WithDbAsync(db => db.Members.SingleAsync());
        Assert.Equal(("Ben Ortiz", new DateOnly(1990, 1, 1)), (stored.FullName, stored.BirthDate));
    }
}
