using IAM.API.Services.Interfaces;

namespace IAM.API.Services;

public class BCryptPasswordHasher : IPasswordHasher
{
    public string Hash(string password)
    {
#if DEBUG
        int workFactor = 4;
#else
        int workFactor = 12;
#endif
        return BCrypt.Net.BCrypt.HashPassword(password, workFactor);
    }

    public bool Verify(string password, string passwordHash)
    {
        return BCrypt.Net.BCrypt.Verify(password, passwordHash);
    }
}
