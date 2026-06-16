using IAM.API.Models;

namespace IAM.API.Services.Interfaces;

public interface IJwtTokenService
{
    string GenerateToken(User user);
    int GetExpiryMinutes();
}
