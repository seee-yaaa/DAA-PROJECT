#ifndef CLOCKWORK_GAME_STATE_HPP
#define CLOCKWORK_GAME_STATE_HPP

#include <vector>

// Represents the courier's current position, resource budgets, and score.
struct CourierState {
    int currentNode = 0;        // Current city intersection vertex
    int currentTime = 0;        // Elapsed shift time
    int remainingTime = 0;      // Remaining available shift time
    int remainingBattery = 0;   // Remaining battery units
    int score = 0;              // Accumulated shift score
};

// Represents the result of a shortest-path route query under Policy A.
struct RouteResult {
    bool reachable = false;     // True if a valid path of open roads exists
    int totalTravelTime = 0;    // Minimum total travel time along the path
    int totalEnergy = 0;        // Sum of energy costs along the selected minimum-time path
    std::vector<int> path;      // Ordered sequence of vertices from source to destination
};

#endif // CLOCKWORK_GAME_STATE_HPP
