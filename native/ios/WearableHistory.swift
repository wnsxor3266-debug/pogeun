import Foundation
import HealthKit

/// Call only for a user-selected metric. Requires HealthKit capability and NSHealthShareUsageDescription.
/// System read denial can appear as an empty result. Never infer a zero measurement.
@available(iOS 16.0, *)
final class WearableHistory {
    enum Metric { case sleep, pulse, oxygen }
    struct Reading: Sendable {
        let start, end: Date
        let deviceSource: String
        let value: Double
    }
    enum Problem: Error { case unavailable, tooManySamples }
    private let store = HKHealthStore()

    func fetch(_ metric: Metric, ending end: Date = Date()) async throws -> [Reading] {
        guard HKHealthStore.isHealthDataAvailable() else { throw Problem.unavailable }
        let kind: HKSampleType
        let unit: HKUnit?
        switch metric {
        case .sleep:
            kind = HKCategoryType(.sleepAnalysis)
            unit = nil
        case .pulse:
            kind = HKQuantityType(.heartRate)
            unit = HKUnit.count().unitDivided(by: HKUnit.minute())
        case .oxygen:
            kind = HKQuantityType(.oxygenSaturation)
            unit = HKUnit.percent()
        }
        try await store.requestAuthorization(toShare: [], read: [kind])
        try Task.checkCancellation()
        let start = end.addingTimeInterval(-86400)
        let interval = HKQuery.predicateForSamples(withStart:start,end:end,options:[])
        let samples: [HKSample] = try await withCheckedThrowingContinuation { continuation in
            let query = HKSampleQuery(sampleType:kind,predicate:interval,limit:50001,
                                      sortDescriptors:[NSSortDescriptor(key:HKSampleSortIdentifierStartDate,ascending:true)]) {
                _, records, error in
                if let error { continuation.resume(throwing:error) }
                else { continuation.resume(returning:records ?? []) }
            }
            store.execute(query)
        }
        try Task.checkCancellation()
        guard samples.count <= 50000 else { throw Problem.tooManySamples }
        return samples.compactMap { sample in
            let value: Double
            if let stage = sample as? HKCategorySample {
                // HKCategoryValueSleepAnalysis raw value. Exclude in-bed and awake from sleep duration.
                guard let state = HKCategoryValueSleepAnalysis(rawValue:stage.value),
                      [.asleepUnspecified,.asleepCore,.asleepDeep,.asleepREM].contains(state) else { return nil }
                value = Double(stage.value)
            } else if let quantity = sample as? HKQuantitySample, let unit {
                let raw = quantity.quantity.doubleValue(for:unit)
                value = metric == .oxygen ? raw * 100 : raw
            } else { return nil }
            guard value.isFinite else { return nil }
            return Reading(start:max(sample.startDate,start),end:min(sample.endDate,end),
                           deviceSource:sample.sourceRevision.source.bundleIdentifier,value:value)
        }
    }
}
