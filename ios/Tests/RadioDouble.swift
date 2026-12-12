// Minimal Linux-only stand-in. It records calls. Tests deliver delegate events explicitly.
// Deliberately absent from the Xcode target. This does not check Apple's SDK signatures.
import Foundation

public protocol CBCentralManagerDelegate: AnyObject {}
public protocol CBPeripheralDelegate: AnyObject {}
public enum State { case unknown, unsupported, unauthorized, poweredOff, resetting, poweredOn }
public enum WriteType { case withResponse }
public let CBCentralManagerOptionShowPowerAlertKey = "showPowerAlert"
public struct CBUUID: Equatable {
    let value: String
    public init(string: String) { value = string }
}

public final class RadioClock {
    public private(set) var time: TimeInterval = 0
    private var events: [(deadline: TimeInterval, work: DispatchWorkItem)] = []
    public init() {}

    public func schedule(_ seconds: Int, _ work: DispatchWorkItem) {
        events.append((time + Double(seconds), work))
        events.sort { $0.deadline < $1.deadline }
    }

    public func advance(_ seconds: TimeInterval) {
        let end = time + seconds
        while let event = events.first, event.deadline <= end {
            events.removeFirst()
            time = event.deadline
            if !event.work.isCancelled { event.work.perform() }
        }
        time = end
    }
}

public class CBCentralManager {
    public static var latest: CBCentralManager!
    public weak var delegate: CBCentralManagerDelegate?
    public var state: State = .unknown
    public var scan: [CBUUID]?
    public var target: CBPeripheral?
    public private(set) var scans = 0
    public private(set) var connections = 0
    public private(set) var cancellations = 0
    public init(delegate: CBCentralManagerDelegate, queue: DispatchQueue, options: [String: Any]) {
        self.delegate = delegate
        Self.latest = self
    }
    public func scanForPeripherals(withServices services: [CBUUID]) {
        scans += 1
        scan = services
    }
    public func stopScan() { scan = nil }
    public func connect(_ device: CBPeripheral) {
        precondition(target == nil)
        connections += 1
        target = device
    }
    public func cancelPeripheralConnection(_ device: CBPeripheral) {
        precondition(target === device)
        cancellations += 1
        target = nil
    }
}

public class CBPeripheral {
    public let identifier: UUID
    public weak var delegate: CBPeripheralDelegate?
    public var services: [CBService]?
    public var subscription: CBCharacteristic?
    public var writes: [Data] = []
    public init(identifier: UUID = UUID()) { self.identifier = identifier }
    public func discoverServices(_ services: [CBUUID]) { self.services = services.map(CBService.init) }
    public func discoverCharacteristics(_ ids: [CBUUID], for service: CBService) {
        service.characteristics = ids.map(CBCharacteristic.init)
    }
    public func maximumWriteValueLength(for type: WriteType) -> Int { 20 }
    public func setNotifyValue(_ enabled: Bool, for characteristic: CBCharacteristic) {
        subscription = enabled ? characteristic : nil
    }
    public func writeValue(_ data: Data, for characteristic: CBCharacteristic, type: WriteType) {
        precondition(characteristic.properties.contains(.write))
        writes.append(data)
    }
}

public class CBService {
    public let uuid: CBUUID
    public var characteristics: [CBCharacteristic]?
    init(_ uuid: CBUUID) { self.uuid = uuid }
}

public class CBCharacteristic {
    public enum Property { case write, notify }
    public let uuid: CBUUID
    public let properties: [Property]
    public var value: Data?
    public var isNotifying = false
    init(_ uuid: CBUUID) {
        self.uuid = uuid
        properties = uuid.value.hasPrefix("63c31e01") ? [.write] : [.notify]
    }
}
