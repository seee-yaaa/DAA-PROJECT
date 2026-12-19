#ifndef CLOCKWORK_JSON_ADAPTER_HPP
#define CLOCKWORK_JSON_ADAPTER_HPP

#include <string>

// Result of processing a single JSON CLI command.
struct JsonCommandResult {
    bool ok = false;            // True if input was valid and outputJson is populated
    std::string outputJson;     // Serialized JSON response for stdout
    std::string errorMessage;   // Descriptive error message for stderr when !ok
};

// Parses one JSON request, validates fields, builds the city graph, runs the
// C++ algorithm pipeline (MergeSort, Greedy, DP, Backtracking, Dijkstra route),
// and serializes the JSON response according to docs/json-protocol.md.
JsonCommandResult processJsonCommand(const std::string& inputJson);

#endif // CLOCKWORK_JSON_ADAPTER_HPP
