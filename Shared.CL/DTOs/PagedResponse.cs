namespace Shared.CL.DTOs;

public class PagedResponse<T>
{
    public IEnumerable<T> Items { get; set; } = new List<T>();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }

    public int TotalPages
    {
        get
        {
            if (PageSize <= 0)
            {
                return 0;
            }
            return (int)Math.Ceiling((double)TotalCount / PageSize);
        }
    }

    public bool HasPreviousPage
    {
        get { return Page > 1; }
    }

    public bool HasNextPage
    {
        get { return Page < TotalPages; }
    }

    public static PagedResponse<T> Create(IEnumerable<T> items, int totalCount, int page, int pageSize)
    {
        return new PagedResponse<T>
        {
            Items = items,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize
        };
    }
}
