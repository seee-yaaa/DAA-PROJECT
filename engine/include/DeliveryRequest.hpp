#ifndef CLOCKWORK_DELIVERY_REQUEST_HPP
#define CLOCKWORK_DELIVERY_REQUEST_HPP

// Lifecycle status of a delivery request during a courier shift.
enum class DeliveryStatus {
    Pending,
    Accepted,
    Completed,
    Expired,
    Rejected
};

// Represents a single customer delivery request in Chronopolis.
struct DeliveryRequest {
    int id = 0;                 // Unique delivery identifier
    int pickupNode = -1;        // Optional pickup intersection (-1 if courier is already at pickup)
    int destinationNode = -1;   // Destination intersection vertex
    int reward = 0;             // Points earned when completed
    int deadline = 0;           // Absolute shift time by which delivery should be completed
    int serviceTime = 0;        // Time spent at destination to hand off the parcel
    int estimatedEnergy = 0;    // Estimated battery cost used by fixed-cost models (e.g., DP)
    DeliveryStatus status = DeliveryStatus::Pending;
};

#endif // CLOCKWORK_DELIVERY_REQUEST_HPP
