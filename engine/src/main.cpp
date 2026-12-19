#include "JsonAdapter.hpp"

#include <iostream>
#include <iterator>
#include <string>

int main() {
    const std::string inputJson(
        (std::istreambuf_iterator<char>(std::cin)),
        std::istreambuf_iterator<char>()
    );

    const JsonCommandResult res = processJsonCommand(inputJson);
    if (!res.ok) {
        std::cerr << res.errorMessage << "\n";
        return 1;
    }

    std::cout << res.outputJson << "\n";
    return 0;
}
