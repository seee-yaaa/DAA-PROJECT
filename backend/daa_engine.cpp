#include <cstddef>
#include <iostream>
#include <string>

#include "daa_engine.hpp"

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    constexpr std::size_t MAX_STDIN_BYTES = 2 * 1024 * 1024;
    std::string input;
    char buf[8192];

    while (std::cin.read(buf, sizeof(buf)) || std::cin.gcount() > 0) {
        const std::size_t count = static_cast<std::size_t>(std::cin.gcount());
        if (input.size() + count > MAX_STDIN_BYTES) {
            std::cout << daa::errorResponse("Input payload exceeds maximum allowed size of 2 MiB.").dump() << '\n';
            return 1;
        }
        input.append(buf, count);
    }

    if (input.empty()) {
        std::cout << daa::errorResponse("Empty stdin input; expected JSON request.").dump() << '\n';
        return 1;
    }

    daa::json req;
    try {
        req = daa::json::parse(input);
    } catch (const daa::json::parse_error& e) {
        std::cout << daa::errorResponse(std::string("Malformed JSON: ") + e.what()).dump() << '\n';
        return 1;
    }

    int exitCode = 0;
    const daa::json res = daa::executeEngine(req, exitCode);
    std::cout << res.dump() << '\n';
    return exitCode;
}
