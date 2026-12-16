// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title RuralBiz DocumentRegistry
 * @notice Stores tamper-evident SHA-256 document fingerprints and verification status metadata ONLY.
 * @dev Strictly stores cryptographic hashes and minimal non-PII status metadata on-chain.
 */
contract DocumentRegistry {
    enum VerificationStatus {
        Unregistered,
        Pending,
        Verified,
        Rejected,
        Revoked
    }

    struct DocumentRecord {
        bytes32 docHash;
        string docType;
        address submittedBy;
        address reviewedBy;
        uint256 registeredAt;
        uint256 updatedAt;
        VerificationStatus status;
        string reviewNote;
    }

    address public owner;
    mapping(address => bool) public authorizedVerifiers;
    mapping(bytes32 => DocumentRecord) private records;

    event VerifierUpdated(address indexed verifier, bool authorized);
    event DocumentRegistered(bytes32 indexed docHash, string docType, address indexed submittedBy, uint256 timestamp);
    event DocumentStatusUpdated(
        bytes32 indexed docHash,
        VerificationStatus status,
        address indexed reviewedBy,
        string reviewNote,
        uint256 timestamp
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Only contract owner");
        _;
    }

    modifier onlyVerifier() {
        require(msg.sender == owner || authorizedVerifiers[msg.sender], "Not an authorized verifier");
        _;
    }

    constructor() {
        owner = msg.sender;
        authorizedVerifiers[msg.sender] = true;
    }

    function setVerifier(address verifier, bool authorized) external onlyOwner {
        require(verifier != address(0), "Invalid verifier address");
        authorizedVerifiers[verifier] = authorized;
        emit VerifierUpdated(verifier, authorized);
    }

    function registerDocument(bytes32 docHash, string calldata docType) external {
        require(docHash != bytes32(0), "Empty document hash");
        require(records[docHash].status == VerificationStatus.Unregistered, "Document hash already anchored");

        records[docHash] = DocumentRecord({
            docHash: docHash,
            docType: docType,
            submittedBy: msg.sender,
            reviewedBy: address(0),
            registeredAt: block.timestamp,
            updatedAt: block.timestamp,
            status: VerificationStatus.Pending,
            reviewNote: "Anchored pending human verifier review"
        });

        emit DocumentRegistered(docHash, docType, msg.sender, block.timestamp);
    }

    function updateVerificationStatus(
        bytes32 docHash,
        VerificationStatus newStatus,
        string calldata reviewNote
    ) external onlyVerifier {
        require(records[docHash].status != VerificationStatus.Unregistered, "Document hash not registered");
        require(
            newStatus == VerificationStatus.Verified ||
                newStatus == VerificationStatus.Rejected ||
                newStatus == VerificationStatus.Revoked,
            "Invalid target verification status"
        );

        records[docHash].status = newStatus;
        records[docHash].reviewedBy = msg.sender;
        records[docHash].updatedAt = block.timestamp;
        records[docHash].reviewNote = reviewNote;

        emit DocumentStatusUpdated(docHash, newStatus, msg.sender, reviewNote, block.timestamp);
    }

    function verifyHash(
        bytes32 docHash
    )
        external
        view
        returns (
            bool exists,
            VerificationStatus status,
            address submittedBy,
            address reviewedBy,
            uint256 registeredAt,
            uint256 updatedAt
        )
    {
        DocumentRecord storage rec = records[docHash];
        return (
            rec.status != VerificationStatus.Unregistered,
            rec.status,
            rec.submittedBy,
            rec.reviewedBy,
            rec.registeredAt,
            rec.updatedAt
        );
    }
}
