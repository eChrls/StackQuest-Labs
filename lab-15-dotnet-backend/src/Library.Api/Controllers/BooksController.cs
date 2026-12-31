using System.ComponentModel.DataAnnotations;
using Library.Api.Contracts;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/books")]
public class BooksController(CatalogueService catalogue) : ControllerBase
{
    [HttpGet]
    public Task<Page<BookResponse>> Search(
        string? q,
        [Range(1, 10_000)] int page = 1,
        [Range(1, 100)] int pageSize = 20,
        CancellationToken cancellationToken = default) =>
        catalogue.SearchAsync(q, page, pageSize, cancellationToken);
}
