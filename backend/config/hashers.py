from django.contrib.auth.hashers import Argon2PasswordHasher


class TestArgon2PasswordHasher(Argon2PasswordHasher):
    """Lightweight Argon2id parameters for automated test runs on memory-constrained hosts."""

    time_cost = 1
    memory_cost = 1024
    parallelism = 1
