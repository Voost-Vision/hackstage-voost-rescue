// Local test double. No radio, hardware permissions or OS scheduling.
import Foundation

public let CBPeripheralManagerOptionRestoreIdentifierKey = "restore"
public let CBPeripheralManagerRestoredStateServicesKey = "services"
public let CBAdvertisementDataServiceUUIDsKey = "uuids"

public struct CBUUID: Equatable {
    public let string: String
    public init(string: String) { self.string = string }
}

public enum CBManagerState { case unknown, poweredOn, poweredOff, resetting, unauthorized, unsupported }
public enum CBATTError {
    public enum Code {
        case success, requestNotSupported, invalidOffset, writeNotPermitted
        case invalidAttributeValueLength, invalidPdu, insufficientResources
    }
}
public struct CBAttributePermissions: OptionSet {
    public let rawValue: Int
    public init(rawValue: Int) { self.rawValue = rawValue }
    public static let writeable = Self(rawValue: 1)
}
public enum CBCharacteristicProperties { case write, notify }

public final class CBCentral {
    public let identifier = UUID()
    public var maximumUpdateValueLength = 20
    public init() {}
}

public class CBCharacteristic {
    public let uuid: CBUUID
    public let properties: CBCharacteristicProperties
    init(_ uuid: CBUUID, _ properties: CBCharacteristicProperties) {
        self.uuid = uuid
        self.properties = properties
    }
}
public final class CBMutableCharacteristic: CBCharacteristic {
    public var subscribedCentrals: [CBCentral]? = []
    public init(type: CBUUID, properties: CBCharacteristicProperties,
                value: Data?, permissions: CBAttributePermissions) {
        precondition(value == nil)
        precondition(permissions == (properties == .write ? .writeable : []))
        super.init(type, properties)
    }
}

public class CBService {
    public let uuid: CBUUID
    public let isPrimary: Bool
    public var characteristics: [CBCharacteristic]?
    public init(type: CBUUID, primary: Bool) { uuid = type; isPrimary = primary }
}
public final class CBMutableService: CBService {}

public final class CBATTRequest {
    public let characteristic: CBCharacteristic
    public let central: CBCentral
    public let value: Data?
    public let offset: Int
    public init(_ characteristic: CBCharacteristic, _ central: CBCentral, _ value: Data?, _ offset: Int = 0) {
        self.characteristic = characteristic
        self.central = central
        self.value = value
        self.offset = offset
    }
}

public protocol CBPeripheralManagerDelegate: AnyObject {
    func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager)
    func peripheralManager(_ peripheral: CBPeripheralManager, willRestoreState dict: [String: Any])
    func peripheralManager(_ peripheral: CBPeripheralManager, didAdd service: CBService, error: Error?)
    func peripheralManagerDidStartAdvertising(_ peripheral: CBPeripheralManager, error: Error?)
    func peripheralManager(_ peripheral: CBPeripheralManager, didReceiveWrite requests: [CBATTRequest])
    func peripheralManager(_ peripheral: CBPeripheralManager, central: CBCentral,
                           didSubscribeTo characteristic: CBCharacteristic)
    func peripheralManager(_ peripheral: CBPeripheralManager, central: CBCentral,
                           didUnsubscribeFrom characteristic: CBCharacteristic)
    func peripheralManagerIsReady(toUpdateSubscribers peripheral: CBPeripheralManager)
}

public final class CBPeripheralManager {
    public static var current: CBPeripheralManager?
    public weak var delegate: CBPeripheralManagerDelegate?
    public var state: CBManagerState = .unknown
    public var isAdvertising = false
    public var services: [CBMutableService] = []
    public var advertising: [[String: Any]] = []
    public var replies: [CBATTError.Code] = []
    public var available = Int.max
    public var sent: [(CBCentral, Data)] = []
    public let restoreID: String

    public init(delegate: CBPeripheralManagerDelegate?, queue: DispatchQueue?, options: [String: Any]?) {
        self.delegate = delegate
        restoreID = options![CBPeripheralManagerOptionRestoreIdentifierKey] as! String
        Self.current = self
    }
    public func add(_ service: CBMutableService) { services.append(service) }
    public func removeAllServices() { services.removeAll() }
    public func startAdvertising(_ data: [String: Any]) { advertising.append(data) }
    public func stopAdvertising() { isAdvertising = false }
    public func respond(to request: CBATTRequest, withResult result: CBATTError.Code) {
        replies.append(result)
    }
    public func updateValue(_ data: Data, for characteristic: CBMutableCharacteristic,
                            onSubscribedCentrals targets: [CBCentral]?) -> Bool {
        precondition(characteristic.properties == .notify && targets?.count == 1)
        guard available > 0 else { return false }
        available -= 1
        sent.append((targets![0], data))
        return true
    }
}
